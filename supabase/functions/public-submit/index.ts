// Server-side write path for partner inquiries (anonymous, honeypot + per-IP rate limit),
// contact form messages (anonymous, US-only, honeypot + fill time + per-IP and per-email limits,
// emailed to support@coupondonation.com), testimonial submissions (signed-in, explicit consent,
// always pending review) and guest card donations (no account needed, founder request Nov 2026:
// honeypot + fill time, limits per network, per email and for the whole site, always checked by the
// team before anyone receives the card).
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';
import { NOTIFY_SENDER, type RenderedEmail } from '../_shared/email-layout.ts';
import { isSuppressed, suppress, unsuppress } from '../_shared/suppression.ts';
import { HOUR, clientIp, overLimit } from '../_shared/rate-limit.ts';
import {
  CONTACT_TOPIC_VALUES, MESSAGE_MAX, MESSAGE_MIN, MIN_FILL_MS, PER_EMAIL_PER_DAY, PER_IP_PER_HOUR, SUPPORT_EMAIL, US_REGIONS,
  cleanLine, cleanMessage, normalizeUsPhone, renderContactConfirmation, renderSupportEmail,
} from '../_shared/contact-message.ts';
import { postEmail } from '../_shared/mailer.ts';
import { SMS_CONSENT_TEXTS, SMS_PHONE_NEEDED } from '../_shared/sms-consent.ts';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const clean = (s?: string | null) => (s ?? '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f]/g, ' ').trim();

const Partner = z.object({
  action: z.literal('partner'),
  website: z.string().max(200).optional(), // honeypot
  org_name: z.string().min(2).max(160), org_type: z.string().min(2).max(60),
  contact_name: z.string().min(2).max(120), email: z.string().email().max(255),
  city_state: z.string().max(120).optional().nullable(),
  families_count: z.number().int().min(0).max(100000).optional().nullable(),
  message: z.string().max(2000).optional().nullable(),
});
const Testimonial = z.object({
  action: z.literal('testimonial'),
  quote: z.string().min(10).max(300), consent: z.literal(true),
  anonymous: z.boolean(), role: z.enum(['donor', 'recipient']),
});
const Contact = z.object({
  action: z.literal('contact'),
  website: z.string().max(200).optional(), // honeypot
  elapsed_ms: z.number().int().min(0).max(864_000_000).optional(),
  name: z.string().trim().min(2).max(120), email: z.string().trim().email().max(255),
  phone: z.string().max(32).optional().nullable(),
  state: z.string().length(2), topic: z.enum(CONTACT_TOPIC_VALUES),
  message: z.string().trim().min(MESSAGE_MIN).max(MESSAGE_MAX),
  page: z.string().max(300).optional().nullable(),
  // The optional text message box (Dec 10, 2026) and the version of the words the person saw.
  sms_consent: z.boolean().optional(),
  sms_consent_version: z.string().max(40).optional().nullable(),
});
const Consent = z.object({
  action: z.literal('consent'),
  email: z.string().trim().email().max(255),
  source: z.enum(['signup', 'contact', 'donate']),
  distinct_id: z.string().max(200).optional().nullable(),
});
const Unsubscribe = z.object({ action: z.literal('followup_unsubscribe'), token: z.string().uuid() });
// Guest card donations. The screenshot goes up first through a one-time link (card_photo).
const GUEST_PHOTO = /^guest\/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$/;
const opt = (max: number) => z.string().max(max).optional().nullable();
const CardPhoto = z.object({ action: z.literal('card_photo'), ext: z.enum(['jpg', 'jpeg', 'png', 'webp']) });
const Card = z.object({
  action: z.literal('card'),
  website: z.string().max(200).optional(), // honeypot
  elapsed_ms: z.number().int().min(0).max(864_000_000).optional(),
  name: opt(120), email: z.union([z.string().trim().email().max(255), z.literal('')]).optional().nullable(),
  anonymous: z.boolean(), confirmed: z.literal(true), terms_version: opt(20),
  store: z.string().trim().min(1).max(60), type: z.enum(['gift_card', 'store_coupon', 'promo_code']),
  value: z.number().positive().max(2000).optional().nullable(), discount: opt(140),
  code: opt(200), pin: opt(40), url: opt(500), expires: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  terms: opt(2000), note: opt(500), photo_path: z.string().regex(GUEST_PHOTO).optional().nullable(),
  fundraiser: z.string().uuid().optional().nullable(),
});
const DAY = 24 * HOUR;
const CARD_PER_NETWORK_PER_DAY = 5;
const CARD_PER_EMAIL_PER_DAY = 5;
const CARD_GUESTS_PER_DAY = 60; // the whole site, so many networks together can't flood the review queue
const Body = z.discriminatedUnion('action', [Partner, Contact, Testimonial, Consent, Unsubscribe, CardPhoto, Card]);

async function sendEmail(to: string, replyTo: string, email: RenderedEmail): Promise<'sent' | 'failed' | 'skipped'> {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) return 'skipped';
  try {
    const r = await postEmail(key, { from: NOTIFY_SENDER.from, reply_to: replyTo, to: [to], subject: email.subject, html: email.html, text: email.text });
    if (!r.ok) console.error('contact email failed', r.status, (await r.text()).slice(0, 300));
    return r.ok ? 'sent' : 'failed';
  } catch (e) {
    console.error('contact email error', e);
    return 'failed';
  }
}

async function sha256(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return json({ error: 'Please check the form fields.', details: parsed.error.flatten().fieldErrors }, 400);
  const b = parsed.data;

  if (b.action === 'partner') {
    if (b.website) return json({ ok: true }); // honeypot: silently accept, store nothing
    const ip = clientIp(req);
    const ipHash = await sha256(`partner:${ip}`);
    const hourAgo = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await admin.from('partner_rate_limits').select('id', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', hourAgo);
    if ((count ?? 0) >= 3) return json({ error: 'Too many submissions. Please try again in an hour.' }, 429);
    await admin.from('partner_rate_limits').insert({ ip_hash: ipHash });
    const { error } = await admin.from('partner_inquiries').insert({
      org_name: clean(b.org_name), org_type: clean(b.org_type), contact_name: clean(b.contact_name),
      email: b.email.trim().toLowerCase(), city_state: clean(b.city_state) || null,
      families_count: b.families_count ?? null, message: clean(b.message) || null,
    });
    if (error) return json({ error: 'Could not save your inquiry.' }, 500);
    return json({ ok: true });
  }

  if (b.action === 'contact') {
    // Honeypot filled or sent faster than a person could: accept quietly, store and send nothing.
    if (b.website || (b.elapsed_ms ?? MIN_FILL_MS) < MIN_FILL_MS) return json({ ok: true, confirmed: true });
    const name = cleanLine(b.name, 120);
    const email = b.email.trim().toLowerCase();
    const state = b.state.toUpperCase();
    const phone = normalizeUsPhone(b.phone);
    const message = cleanMessage(b.message);
    const fieldErrors: Record<string, string[]> = {};
    if (name.length < 2) fieldErrors.name = ['Enter your name.'];
    if (!US_REGIONS[state]) fieldErrors.state = ['Choose the US state you live in.'];
    if (phone === 'invalid') fieldErrors.phone = ['Enter a 10-digit US number, or leave it blank.'];
    // Agreeing to texts needs a mobile number and wording we showed (every version is kept in sms-consent.ts).
    const smsConsent = b.sms_consent === true;
    const smsVersion = smsConsent ? (b.sms_consent_version ?? '') : null;
    const smsText = smsVersion && Object.hasOwn(SMS_CONSENT_TEXTS, smsVersion) ? SMS_CONSENT_TEXTS[smsVersion] : undefined;
    if (smsConsent && !phone) fieldErrors.phone = [SMS_PHONE_NEEDED];
    if (smsConsent && !smsText) return json({ error: 'Please reload the page and send your message again.' }, 400);
    if (message.length < MESSAGE_MIN) fieldErrors.message = ['Write a little more so we can help.'];
    if (Object.keys(fieldErrors).length) return json({ error: 'Please check the form fields.', details: fieldErrors }, 400);

    const ip = clientIp(req);
    const ipHash = await sha256(`contact:${ip}`);
    const hourAgo = new Date(Date.now() - 3600_000).toISOString();
    const dayAgo = new Date(Date.now() - 86400_000).toISOString();
    const [{ count: fromIp }, { count: fromEmail }] = await Promise.all([
      admin.from('contact_rate_limits').select('id', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', hourAgo),
      admin.from('contact_messages').select('id', { count: 'exact', head: true }).eq('email', email).gte('created_at', dayAgo),
    ]);
    if ((fromIp ?? 0) >= PER_IP_PER_HOUR || (fromEmail ?? 0) >= PER_EMAIL_PER_DAY) {
      return json({ error: 'You have sent several messages already. Please try again later, or email support@coupondonation.com.' }, 429);
    }
    await admin.from('contact_rate_limits').insert({ ip_hash: ipHash });

    // A signed-in sender is linked to their account so the team can see who wrote.
    const token = req.headers.get('Authorization')?.replace('Bearer ', '');
    const { data: who } = token ? await admin.auth.getUser(token).catch(() => ({ data: { user: null } })) : { data: { user: null } };
    const userId = who?.user?.id ?? null;
    const page = b.page && b.page.startsWith('/') ? cleanLine(b.page, 300) : null;

    const smsAt = smsConsent ? new Date().toISOString() : null;
    const { data: row, error } = await admin.from('contact_messages').insert({
      name, email, phone, state, topic: b.topic, message, page, user_id: userId,
      sms_consent: smsConsent, sms_consent_at: smsAt, sms_consent_version: smsVersion,
    }).select('id, created_at').single();
    if (error || !row) { console.error('contact insert failed', error); return json({ error: 'Your message could not be saved. Please try again, or email support@coupondonation.com.' }, 500); }
    if (smsConsent && phone && phone !== 'invalid' && smsText) {
      // Proof of consent: the exact words shown, when, where, the number and a scrambled network address.
      const { error: proofError } = await admin.from('sms_consents').insert({
        created_at: smsAt, phone, name, email, source: 'contact_form', page, consent_version: smsVersion, consent_text: smsText,
        ip_hash: ipHash, user_agent: cleanLine(req.headers.get('user-agent'), 300) || null, user_id: userId, contact_message_id: row.id,
      });
      if (proofError) console.error('sms consent insert failed', proofError);
    }

    const record = { id: row.id, name, email, phone, state, topic: b.topic, message, page, createdAt: row.created_at, signedIn: !!userId, smsConsent };
    const [toSupport, toSender] = await Promise.all([
      sendEmail(SUPPORT_EMAIL, email, renderSupportEmail(record)),
      sendEmail(email, SUPPORT_EMAIL, renderContactConfirmation(record)),
    ]);
    await admin.from('contact_messages').update({ support_email_status: toSupport, confirmation_email_status: toSender }).eq('id', row.id);
    return json({ ok: true, confirmed: toSender === 'sent' });
  }

  if (b.action === 'consent') {
    // Explicit tick only. A fresh tick is new consent, so it lifts an earlier unsubscribe.
    const email = b.email.toLowerCase();
    const token = req.headers.get('Authorization')?.replace('Bearer ', '');
    const { data: who } = token ? await admin.auth.getUser(token).catch(() => ({ data: { user: null } })) : { data: { user: null } };
    const userId = who?.user?.email?.toLowerCase() === email ? who.user!.id : null;
    const { data: existing } = await admin.from('visitor_consents').select('id, user_id, posthog_distinct_id').eq('email', email).maybeSingle();
    if (!userId) {
      // Without a signed-in match nothing shows the address belongs to the sender. Only a first-time
      // opt-in is recorded; an existing choice or an earlier unsubscribe is never changed, so nobody
      // can sign someone else back up for emails.
      if (await overLimit(admin, 'consent-ip', clientIp(req), 10, HOUR)) return json({ ok: true });
      if (existing || await isSuppressed(admin, email)) return json({ ok: true });
      // And a ceiling on new addresses for the whole site, so many networks together can't add
      // strangers in bulk.
      if (await overLimit(admin, 'consent-all', 'all', 200, HOUR)) return json({ ok: true });
      const { error } = await admin.from('visitor_consents').insert({
        email, email_source: b.source, consent_status: 'opted_in', consent_time: new Date().toISOString(), opted_out_at: null,
        user_id: null, posthog_distinct_id: b.distinct_id || null, updated_at: new Date().toISOString(),
      });
      if (error) { console.error('consent save failed', error.message); return json({ error: 'Could not save your choice.' }, 500); }
      return json({ ok: true });
    }
    const patch = {
      email, email_source: b.source, consent_status: 'opted_in', consent_time: new Date().toISOString(), opted_out_at: null,
      user_id: userId ?? existing?.user_id ?? null,
      posthog_distinct_id: userId ?? existing?.posthog_distinct_id ?? (b.distinct_id || null),
      updated_at: new Date().toISOString(),
    };
    const { error } = existing
      ? await admin.from('visitor_consents').update(patch).eq('id', existing.id)
      : await admin.from('visitor_consents').insert(patch);
    if (error) { console.error('consent save failed', error.message); return json({ error: 'Could not save your choice.' }, 500); }
    await unsuppress(admin, email);
    return json({ ok: true });
  }

  if (b.action === 'card_photo') {
    // A one-time upload link for a guest's screenshot, in guest/ of the private card-donations bucket
    // (its own type and size limits apply). Only the team can open it.
    if (await overLimit(admin, 'card-photo-ip', clientIp(req), 10, DAY)) return json({ error: 'Too many uploads today. Please try again tomorrow, or leave the screenshot out.' }, 429);
    const path = `guest/${crypto.randomUUID()}.${b.ext}`;
    const { data, error } = await admin.storage.from('card-donations').createSignedUploadUrl(path);
    if (error || !data) { console.error('card photo link failed', error?.message); return json({ error: 'The screenshot couldn’t be uploaded. You can leave it out.' }, 500); }
    return json({ path, token: data.token });
  }

  if (b.action === 'card') {
    // Honeypot filled or sent faster than a person could: accept quietly, store nothing.
    if (b.website || (b.elapsed_ms ?? 10_000) < 4_000) return json({ ok: true });
    const email = (b.email ?? '').trim().toLowerCase() || null;
    const limited = 'You’ve donated several cards today. Thank you! Please try again tomorrow.';
    if (await overLimit(admin, 'card-ip', clientIp(req), CARD_PER_NETWORK_PER_DAY, DAY)) return json({ error: limited }, 429);
    if (email && await overLimit(admin, 'card-email', email, CARD_PER_EMAIL_PER_DAY, DAY)) return json({ error: limited }, 429);
    if (await overLimit(admin, 'card-guests', 'all', CARD_GUESTS_PER_DAY, DAY)) {
      return json({ error: 'We’ve received a lot of cards today. Please try again tomorrow, or sign in to donate now.' }, 429);
    }
    const anonymous = b.anonymous || !clean(b.name);
    const { data: id, error } = await admin.rpc('_card_donation_insert', {
      _uid: null, _name: anonymous ? null : clean(b.name).slice(0, 120), _email: anonymous ? null : email, _anon: anonymous,
      _terms_version: clean(b.terms_version) || null, _store: clean(b.store), _type: b.type, _value: b.value ?? null,
      _discount: clean(b.discount) || null, _code: (b.code ?? '').trim() || null, _pin: (b.pin ?? '').trim() || null,
      _url: (b.url ?? '').trim() || null, _expires: b.expires ?? null, _terms: (b.terms ?? '').trim() || null,
      _note: clean(b.note) || null, _photo_path: b.photo_path ?? null, _fundraiser: b.fundraiser ?? null,
    });
    // The database's own checks ("Enter the balance on the card") are written for people; anything else stays in the logs.
    if (error) {
      console.error('guest card failed', error.code, error.message);
      return json({ error: error.code === 'P0001' ? error.message : 'Your card couldn’t be submitted. Please try again.' }, 400);
    }
    return json({ ok: true, id });
  }

  if (b.action === 'followup_unsubscribe') {
    const { data: row } = await admin.from('visitor_consents').select('email').eq('unsubscribe_token', b.token).maybeSingle();
    if (!row) return json({ success: false }, 404);
    await suppress(admin, row.email, 'followup');
    return json({ success: true, email: row.email });
  }

  // Testimonial: signed-in only.
  const token = req.headers.get('Authorization')?.replace('Bearer ', '');
  const { data: u } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const user = u?.user;
  if (!user) return json({ error: 'Please sign in to share your experience.' }, 401);
  const dayAgo = new Date(Date.now() - 86400_000).toISOString();
  const { count } = await admin.from('cms_testimonials').select('id', { count: 'exact', head: true }).eq('submitted_by', user.id).gte('created_at', dayAgo);
  if ((count ?? 0) >= 3) return json({ error: 'You have already shared a few notes today. Thank you!' }, 429);
  const { data: prof } = await admin.from('profiles').select('full_name').eq('user_id', user.id).maybeSingle();
  const parts = clean(prof?.full_name).split(/\s+/).filter(Boolean);
  const name = b.anonymous || !parts.length ? 'Anonymous' : `${parts[0]}${parts[1] ? ` ${parts[parts.length - 1][0]}.` : ''}`;
  const { data: row, error } = await admin.from('cms_testimonials').insert({
    quote: clean(b.quote), name, role: b.role, role_label: b.role === 'donor' ? 'Donor' : 'Recipient',
    verified: false, is_published: false, status: 'pending', submitted_by: user.id,
    is_anonymous: b.anonymous, consent_at: new Date().toISOString(), submitter_role: b.role, display_order: 999,
  }).select('id').single();
  if (error) return json({ error: 'Could not save your note.' }, 500);
  await admin.rpc('admin_auto_task', { _key: `testimonial:${row.id}`, _title: `Review testimonial from ${name}`, _priority: 'low', _type: 'testimonial', _id: row.id, _link: '/admin/testimonials' });
  return json({ ok: true });
});
