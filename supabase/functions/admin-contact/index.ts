// The CouponDonation team contacting a fundraiser's organizer from the admin portal (founder request,
// Nov 2026). One action, "send": posts the message in the fundraiser's team thread (the organizer's
// /messages inbox) and/or emails it from support@coupondonation.com. Staff and admins only; every send is
// rate-limited, written to the audit log, and emails go into email_log with their text.
// Since Nov 15, 2026 (Admin > Emails): "send" can also email one person directly (an account or an address,
// no fundraiser), and the team can see, preview, test and switch the automatic emails
// ("automations", "set_automation", "preview", "test"), and read replies people sent ("inbox", "inbox_set").
// Since Nov 23, 2026: "email_view" shows one sent email as it went out (codes and one-time links hidden).
// Since Dec 8, 2026: emails go out through Zoho CPaaS when it's set up (_shared/mailer.ts), Resend otherwise.
// Since Dec 9, 2026 (Admin > Messages, founder request): "message" posts one team message in a person's or a
// fundraiser's thread with the team (svc_team_post: the person gets the "new message" email notice), and
// "broadcast" sends one message to many (organizers, donors or everyone; svc_team_broadcast), each in their own
// thread. Staff only, rate-limited and audited, like everything here.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { requestUser, UUID_RE, teamRpc } from '../_shared/auth.ts';
import { overLimit, HOUR } from '../_shared/rate-limit.ts';
import { checkTeamMessage, renderTeamEmail, SITE, TEAM_SENDER } from '../_shared/team-contact.ts';
import { sampleEmail } from '../_shared/email-catalog.ts';
import { NOTIFY_SENDER } from '../_shared/email-layout.ts';
import { INBOX_ADDRESS } from '../_shared/email-inbox.ts';
import { CONTENT_DAYS, contentColumns, fetchEmail } from '../_shared/email-log.ts';
import { redactEmail } from '../_shared/email-redact.ts';
import { isCpaasId, postEmail, type LogExtra, type MailPayload } from '../_shared/mailer.ts';

const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i;
const AUTOMATION_KEYS = ['organizer_gift', 'organizer_nudge', 'organizer_week', 'organizer_halfway', 'organizer_goal', 'organizer_quiet', 'welcome'];

async function resend(key: string, payload: MailPayload, log: LogExtra = {}): Promise<{ ok: boolean; id: string | null; raw: string; status: number }> {
  const r = await postEmail(key, payload, log);
  const raw = await r.text();
  let id: string | null = null;
  if (r.ok) { try { id = (JSON.parse(raw) as { id?: string }).id ?? null; } catch { id = null; } }
  return { ok: r.ok, id, raw, status: r.status };
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const fail = (error: string, status = 400) => json({ error }, status);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return fail('Method not allowed', 405);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const user = await requestUser(req, admin);
  if (!user) return fail('Please sign in first.', 401);
  if (!(await teamRpc(req, 'is_admin_staff', { _uid: user.id }))) return fail('Staff access required', 403);
  const body = await req.json().catch(() => ({})) as Record<string, unknown>;
  const action = String(body.action ?? '');

  try {
    // ---- Automatic emails: what is on, and how many went out ----
    if (action === 'automations') {
      const { data: rows } = await admin.from('email_automations').select('key, enabled, enabled_at, updated_at');
      const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
      const { data: sent } = await admin.from('account_emails').select('kind, status, sent_at').gte('claimed_at', since).limit(10000);
      const counts: Record<string, { sent: number; skipped: number; failed: number; last: string | null }> = {};
      for (const m of (sent ?? []) as { kind: string; status: string; sent_at: string | null }[]) {
        const c = counts[m.kind] ??= { sent: 0, skipped: 0, failed: 0, last: null };
        if (m.status === 'sent') { c.sent++; if (m.sent_at && (!c.last || m.sent_at > c.last)) c.last = m.sent_at; }
        else if (m.status === 'skipped') c.skipped++;
        else if (m.status === 'failed') c.failed++;
      }
      return json({ ok: true, switches: rows ?? [], counts });
    }
    if (action === 'set_automation') {
      const key = String(body.key ?? '');
      if (!AUTOMATION_KEYS.includes(key) || typeof body.enabled !== 'boolean') return fail('Unknown email.');
      const { data: before } = await admin.from('email_automations').select('enabled').eq('key', key).maybeSingle();
      // Turning one on starts fresh: nothing that happened while it was off is emailed late.
      const patch = { enabled: body.enabled, updated_at: new Date().toISOString(), updated_by: user.id, ...(body.enabled && !before?.enabled ? { enabled_at: new Date().toISOString() } : {}) };
      const { error } = await admin.from('email_automations').upsert({ key, ...patch }, { onConflict: 'key' });
      if (error) { console.error('set_automation', error); return fail('Could not save. Please try again.', 500); }
      await admin.from('admin_audit_log').insert({ actor_id: user.id, action: 'email.automation', table_name: 'email_automations', before: { key, enabled: before?.enabled ?? null }, after: { key, enabled: body.enabled } });
      return json({ ok: true });
    }
    if (action === 'preview' || action === 'test') {
      const mail = sampleEmail(String(body.key ?? ''));
      if (!mail) return fail('Unknown email.');
      if (action === 'preview') return json({ ok: true, subject: mail.subject, html: mail.html, text: mail.text });
      const to = (user.email ?? '').trim();
      const key = Deno.env.get('RESEND_API_KEY');
      if (!to) return fail('Your account has no email address.');
      if (!key) return fail('Email sending is not set up.');
      if (await overLimit(admin, 'admin-contact-test', user.id, 30, HOUR)) return fail('Too many test emails in an hour. Please wait a little.', 429);
      const r = await resend(key, { from: NOTIFY_SENDER.from, reply_to: NOTIFY_SENDER.replyTo, to: [to], subject: `[Test] ${mail.subject}`, ...(mail.plainText ? {} : { html: mail.html }), text: mail.text });
      if (!r.ok) { console.error('test email', r.status, r.raw); return fail('The test could not be sent. Please try again.', 502); }
      return json({ ok: true, to });
    }
    // ---- One sent email as it went out (Admin > Emails, Nov 23, 2026): its saved copy, or Resend's while it
    // still has it (about 30 days). Codes and one-time links are already hidden in the copy. Every view is audited.
    if (action === 'email_view') {
      const id = String(body.id ?? '');
      if (!UUID_RE.test(id)) return fail('Unknown email.');
      if (await overLimit(admin, 'admin-email-view', user.id, 600, HOUR)) return fail('Too many emails opened in an hour. Please wait a little.', 429);
      const cols = 'id, resend_id, subject, from_email, reply_to, sent_at, body, content_html, content_text, content_state';
      const { data: row } = await admin.from('email_log').select(cols).eq('id', id).maybeSingle();
      if (!row) return fail('Unknown email.', 404);
      let mail = row as Record<string, unknown>;
      const recent = Date.parse(String(row.sent_at)) > Date.now() - CONTENT_DAYS * 86_400_000;
      const key = Deno.env.get('RESEND_API_KEY');
      if (!row.content_state && row.resend_id && recent && key) {
        try {
          const patch = contentColumns(await fetchEmail(key, String(row.resend_id)), row.subject);
          await admin.from('email_log').update(patch).eq('id', id);
          mail = { ...mail, ...patch };
        } catch (e) { console.error('email_view fetch', e); }
      }
      await admin.from('admin_audit_log').insert({ actor_id: user.id, action: 'email.view', table_name: 'email_log', record_id: id });
      const html = (mail.content_html as string | null) ?? null;
      const text = (mail.content_text as string | null) ?? null;
      const seen = redactEmail({ subject: row.subject, html, text });
      const hidden = /\[hidden\]|••••••/.test(`${html ?? ''}${text ?? ''}`);
      return json({ ok: true, html, text, reply_to: mail.reply_to ?? null, from_email: row.from_email, written: row.body ?? null,
        state: html || text ? 'saved' : mail.content_state === 'gone' || !recent ? 'gone' : 'missing', links: seen.links, hidden });
    }
    // ---- Inbox: replies people sent to the team (copied from Resend by admin-dispatch) ----
    if (action === 'inbox') {
      const status = ['open', 'answered', 'done'].includes(String(body.status)) ? String(body.status) : null;
      const limit = Math.min(50, Math.max(1, Number(body.limit) || 25));
      const offset = Math.max(0, Number(body.offset) || 0);
      let q = admin.from('email_inbox').select('id, from_email, from_name, to_email, subject, body, received_at, from_user_id, status, handled_at', { count: 'exact' })
        .order('received_at', { ascending: false }).range(offset, offset + limit - 1);
      if (status) q = q.eq('status', status);
      const { data: rows, count, error } = await q;
      if (error) { console.error('inbox', error); return fail('Could not load the inbox.', 500); }
      const ids = [...new Set((rows ?? []).map((r: { from_user_id: string | null }) => r.from_user_id).filter(Boolean))];
      const { data: people } = ids.length ? await admin.from('profiles').select('user_id, full_name').in('user_id', ids) : { data: [] };
      const names = new Map(((people ?? []) as { user_id: string; full_name: string | null }[]).map((p) => [p.user_id, p.full_name]));
      const { count: open } = await admin.from('email_inbox').select('id', { count: 'exact', head: true }).eq('status', 'open');
      return json({ ok: true, total: count ?? 0, open: open ?? 0, address: INBOX_ADDRESS,
        rows: (rows ?? []).map((r: Record<string, unknown>) => ({ ...r, account_name: r.from_user_id ? names.get(r.from_user_id as string) ?? null : null })) });
    }
    if (action === 'inbox_set') {
      const id = String(body.id ?? '');
      const status = String(body.status ?? '');
      if (!UUID_RE.test(id) || !['open', 'answered', 'done'].includes(status)) return fail('Unknown message.');
      const { error } = await admin.from('email_inbox').update({ status, handled_by: status === 'open' ? null : user.id, handled_at: status === 'open' ? null : new Date().toISOString() }).eq('id', id);
      if (error) { console.error('inbox_set', error); return fail('Could not save. Please try again.', 500); }
      return json({ ok: true });
    }
    // ---- Team messages (Admin > Messages): one person or fundraiser, or many people at once ----
    if (action === 'message' || action === 'broadcast') {
      const text = typeof body.body === 'string' ? body.body.replace(/\r\n?/g, '\n').trim() : '';
      if (!text) return fail('Write a message.');
      if (text.length > 2000) return fail('Keep the message under 2,000 characters.');
      const template = UUID_RE.test(String(body.template_id ?? '')) ? String(body.template_id) : null;
      if (action === 'message') {
        const cid = UUID_RE.test(String(body.conversation_id ?? '')) ? String(body.conversation_id) : null;
        const fid = UUID_RE.test(String(body.fundraiser_id ?? '')) ? String(body.fundraiser_id) : null;
        const uid = UUID_RE.test(String(body.user_id ?? '')) ? String(body.user_id) : null;
        if (!cid && !fid && !uid) return fail('Choose who to write to.');
        if (await overLimit(admin, 'admin-message', user.id, 200, HOUR)) return fail('Too many messages in an hour. Please wait a little.', 429);
        // A short wait before the email notice, so a few quick messages make one email.
        const { data: posted, error } = await admin.rpc('svc_team_post', { _sender: user.id, _body: text, _conversation: cid, _fundraiser: fid, _member: uid,
          _broadcast: null, _notify: true, _delay_minutes: 2 });
        if (error || !posted) { console.error('team message', error); return fail(error?.message?.includes('removed') ? 'This conversation was removed.' : 'Could not send the message. Please try again.', 500); }
        if (template) await admin.rpc('svc_use_message_template', { _id: template });
        await admin.from('admin_audit_log').insert({ actor_id: user.id, action: 'team.message', table_name: 'conversations', record_id: posted.conversation_id,
          after: { message_id: posted.message_id, person: posted.person, template_id: template } });
        return json({ ok: true, ...posted });
      }
      const audience = String(body.audience ?? '');
      if (!['organizers', 'donors', 'everyone'].includes(audience)) return fail('Choose who gets it.');
      if (await overLimit(admin, 'admin-broadcast', user.id, 10, HOUR)) return fail('That’s 10 messages to many people this hour. Please wait a little.', 429);
      const { data: sent, error } = await admin.rpc('svc_team_broadcast', { _sender: user.id, _audience: audience, _body: text, _template: template });
      if (error || !sent) { console.error('broadcast', error); return fail('Could not send the message. Please try again.', 500); }
      await admin.from('admin_audit_log').insert({ actor_id: user.id, action: 'messages.broadcast', table_name: 'team_broadcasts', record_id: sent.broadcast_id,
        after: { audience, recipients: sent.recipients, template_id: template, body: text.slice(0, 500) } });
      return json({ ok: true, ...sent });
    }
    if (action !== 'send') return fail('Unknown action');

    // ---- An email to one person (no fundraiser): an account, or any address ----
    if (!body.fundraiser_id) {
      const uid = String(body.user_id ?? '');
      const typed = String(body.to_email ?? '').trim().toLowerCase();
      if (!UUID_RE.test(uid) && !EMAIL_RE.test(typed)) return fail('Choose who to write to.');
      const m = checkTeamMessage(body.subject, body.body, true);
      if (!m.ok) return fail(m.error);
      if (await overLimit(admin, 'admin-contact', user.id, 60, HOUR)) return fail('Too many messages in an hour. Please wait a little.', 429);
      const { data: person } = UUID_RE.test(uid) ? await admin.from('profiles').select('user_id, email, full_name').eq('user_id', uid).maybeSingle() : { data: null };
      const to = (person?.email ?? typed).trim().toLowerCase();
      if (!EMAIL_RE.test(to)) return fail('That person has no email address on file.');
      const key = Deno.env.get('RESEND_API_KEY');
      if (!key) return fail('Email sending is not set up.');
      const mail = renderTeamEmail({ subject: m.value.subject, body: m.value.body, name: person?.full_name, replyUrl: null });
      const r = await resend(key, { from: TEAM_SENDER.from, reply_to: TEAM_SENDER.replyTo, to: [to], subject: mail.subject, html: mail.html, text: mail.text },
        { category: 'team', to_user_id: person?.user_id ?? null, sent_by: user.id, body: m.value.body });
      if (!r.ok) { console.error('team email', r.status, r.raw); return fail('The email could not be sent. Please try again.', 502); }
      // Through CPaaS the email is already logged with its text; through Resend it's logged here.
      if (!isCpaasId(r.id)) await admin.from('email_log').insert({ resend_id: r.id, to_email: to, to_user_id: person?.user_id ?? null, from_email: TEAM_SENDER.from,
        subject: mail.subject, category: 'team', last_event: 'sent', sent_by: user.id, body: m.value.body });
      await admin.from('admin_audit_log').insert({ actor_id: user.id, action: 'person.contact', table_name: 'profiles', record_id: person?.user_id ?? null,
        after: { email: true, emailed: true, subject: m.value.subject, to: person?.user_id ? null : to } });
      return json({ ok: true, emailed: true, to });
    }

    const fid = String(body.fundraiser_id ?? '');
    if (!UUID_RE.test(fid)) return fail('Choose a fundraiser.');
    const inbox = body.post_inbox !== false;
    const email = body.send_email === true;
    if (!inbox && !email) return fail('Choose the inbox, email or both.');
    const m = checkTeamMessage(body.subject, body.body, email);
    if (!m.ok) return fail(m.error);
    if (await overLimit(admin, 'admin-contact', user.id, 60, HOUR)) return fail('Too many messages in an hour. Please wait a little.', 429);

    const { data: fr } = await admin.from('fundraisers').select('id, title, user_id').eq('id', fid).maybeSingle();
    if (!fr) return fail('Fundraiser not found', 404);
    const { data: owner } = await admin.from('profiles').select('email, full_name').eq('user_id', fr.user_id).maybeSingle();

    // 1) The inbox: one team thread per fundraiser (svc_team_post makes it when needed). Without an email copy,
    // the organizer gets the usual "new message" notice (throttled, respects their setting).
    let conversationId: string | null = null;
    let messageId: string | null = null;
    if (inbox) {
      const { data: posted, error: postErr } = await admin.rpc('svc_team_post', { _sender: user.id, _body: m.value.body, _conversation: null, _fundraiser: fid,
        _member: null, _broadcast: null, _notify: !email, _delay_minutes: 10 });
      if (postErr || !posted) { console.error('team message', postErr); return fail('Could not send the message. Please try again.', 500); }
      conversationId = posted.conversation_id;
      messageId = posted.message_id;
    }

    // 2) The email copy, from support@ so replies reach a person.
    let emailed = false;
    let emailError: string | undefined;
    if (email) {
      const to = (owner?.email ?? '').trim();
      const key = Deno.env.get('RESEND_API_KEY');
      if (!to) emailError = 'The organizer has no email address on file.';
      else if (!key) emailError = 'Email sending is not set up.';
      else {
        const mail = renderTeamEmail({ subject: m.value.subject, body: m.value.body, name: owner?.full_name, fundraiserTitle: fr.title,
          replyUrl: conversationId ? `${SITE}/messages?c=${conversationId}` : null });
        const r = await postEmail(key, { from: TEAM_SENDER.from, reply_to: TEAM_SENDER.replyTo, to: [to], subject: mail.subject, html: mail.html, text: mail.text },
          { category: 'team', to_user_id: fr.user_id, fundraiser_id: fid, conversation_id: conversationId, sent_by: user.id, body: m.value.body });
        const t = await r.text();
        if (!r.ok) { console.error('team email', r.status, t); emailError = 'The email could not be sent. Please try again.'; }
        else {
          emailed = true;
          const resendId = (JSON.parse(t) as { id?: string }).id ?? null;
          // Through CPaaS the email is already logged with its text; through Resend it's logged here.
          if (!isCpaasId(resendId)) await admin.from('email_log').insert({ resend_id: resendId, to_email: to.toLowerCase(), to_user_id: fr.user_id, from_email: TEAM_SENDER.from,
            subject: mail.subject, category: 'team', last_event: 'sent', fundraiser_id: fid, conversation_id: conversationId, sent_by: user.id, body: m.value.body });
          // The email already carries the message; don't send the "new message" notice too.
          if (conversationId) await admin.from('notification_queue').delete().eq('recipient_user_id', fr.user_id).eq('ref_id', conversationId).is('sent_at', null);
        }
      }
    }

    await admin.from('admin_audit_log').insert({ actor_id: user.id, action: 'organizer.contact', table_name: 'fundraisers', record_id: fid,
      after: { inbox, email, emailed, subject: m.value.subject || null, conversation_id: conversationId, message_id: messageId } });
    if (!messageId && !emailed) return fail(emailError ?? 'Nothing was sent.', 502);
    return json({ ok: true, conversation_id: conversationId, message_id: messageId, emailed, email_error: emailError });
  } catch (e) {
    console.error('admin-contact', e);
    return fail('Something went wrong. Please try again.', 500);
  }
});
