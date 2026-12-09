import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';
import { moderate, maskedExcerpt, BLOCKED_EXPLANATION } from '../_shared/moderation.ts';
import { canEditAt, isAllowedReaction, MESSAGE_MAX } from '../_shared/message-rules.ts';
import { HOUR, overLimit } from '../_shared/rate-limit.ts';

const MAX_NEW_CONVERSATIONS_PER_HOUR = 5;
const MAX_MESSAGES_PER_HOUR = 30;
const MAX_BLOCKED_PER_HOUR = 10;
const MAX_EDITS_PER_HOUR = 30;
const MAX_REACTIONS_PER_HOUR = 150;

/** What every answer about one message carries back to the site. */
const MESSAGE_COLUMNS = 'id, conversation_id, sender_id, body, flags, status, created_at, ref_label, reply_to_id, edited_at, deleted_at, reactions';

const Send = z.object({
  action: z.literal('send').optional(),
  fundraiser_id: z.string().uuid().optional(),
  conversation_id: z.string().uuid().optional(),
  body: z.string().min(1).max(MESSAGE_MAX),
  ref_donation_id: z.string().uuid().optional(),
  ref_coupon_id: z.string().uuid().optional(),
  reply_to_id: z.string().uuid().optional(),
}).refine((b) => b.fundraiser_id || b.conversation_id, 'fundraiser_id or conversation_id required');
// Premium messages (founder request, Dec 9, 2026): fix a message within 15 minutes, delete it for everyone,
// react with one emoji from the site's list. All three go through here, so moderation and limits hold.
const Edit = z.object({ action: z.literal('edit'), message_id: z.string().uuid(), body: z.string().min(1).max(MESSAGE_MAX) });
const Delete = z.object({ action: z.literal('delete'), message_id: z.string().uuid() });
const React = z.object({ action: z.literal('react'), message_id: z.string().uuid(), emoji: z.string().max(32).nullable() });

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

// deno-lint-ignore no-explicit-any
type Admin = any;

/** Whether the two people blocked each other (person-level blocks from profiles). */
async function blockedPair(admin: Admin, a: string, b: string | null): Promise<boolean> {
  if (!b || a === b) return false;
  const { data } = await admin.from('user_blocks').select('blocker_id')
    .or(`and(blocker_id.eq.${a},blocked_id.eq.${b}),and(blocker_id.eq.${b},blocked_id.eq.${a})`).limit(1);
  return (data ?? []).length > 0;
}

/**
 * One message and its conversation, for someone who is part of it (the supporter or the fundraiser's team).
 * Anyone else, and anything removed by the team, gets "not found".
 */
async function messageFor(admin: Admin, uid: string, messageId: string) {
  const { data: msg } = await admin.from('messages').select(MESSAGE_COLUMNS).eq('id', messageId).maybeSingle();
  if (!msg || msg.status === 'removed') return null;
  const { data: conv } = await admin.from('conversations').select('id, fundraiser_id, supporter_id, member_id, status, kind').eq('id', msg.conversation_id).maybeSingle();
  if (!conv || conv.status === 'removed') return null;
  // A person's own thread with the team (no fundraiser, Dec 9, 2026): only that person writes here.
  if (conv.member_id) return conv.member_id === uid ? { msg, conv, isTeam: false } : null;
  const { data: team } = await admin.rpc('is_fundraiser_team', { _fid: conv.fundraiser_id, _uid: uid });
  const isTeam = !!team;
  const member = conv.kind === 'team' ? isTeam : conv.supporter_id === uid || isTeam;
  if (!member) return null;
  return { msg, conv, isTeam };
}

/** Whether people may still write here: the conversation is open, the fundraiser too, and nobody blocked anybody. */
async function openFor(admin: Admin, uid: string, conv: { fundraiser_id: string | null; supporter_id: string; member_id?: string | null; status: string; kind: string }, isTeam: boolean): Promise<string | null> {
  if (conv.status !== 'open') return 'This conversation has been closed.';
  if (conv.member_id) return null;
  const { data: fr } = await admin.from('fundraisers').select('user_id, status').eq('id', conv.fundraiser_id).maybeSingle();
  const open = conv.kind === 'team' ? ['active', 'pending', 'paused', 'rejected', 'completed'] : ['active', 'pending'];
  if (!fr || !open.includes(fr.status ?? '')) return 'This fundraiser is no longer open for messages.';
  if (conv.kind !== 'team' && await blockedPair(admin, uid, isTeam ? conv.supporter_id : fr.user_id)) return 'You can’t message this person.';
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Please sign in to send messages.' }, 401);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) return json({ error: 'Please sign in to send messages.' }, 401);
  const uid = userData.user.id;

  // A person the team restricted from messaging (Admin > Messages) can't send, edit or react. They can
  // still delete their own messages.
  const { data: me } = await admin.from('profiles').select('restrictions').eq('user_id', uid).maybeSingle();
  const restricted = (me?.restrictions ?? []).includes('messaging');
  const raw = await req.json().catch(() => ({}));
  const action = typeof raw?.action === 'string' ? raw.action : 'send';
  if (restricted && action !== 'delete') return json({ error: 'Messaging is turned off for your account. Contact support@coupondonation.com.' }, 403);
  const hourAgo = new Date(Date.now() - HOUR).toISOString();

  // ---------------------------------------------------------------- delete for everyone
  if (action === 'delete') {
    const p = Delete.safeParse(raw);
    if (!p.success) return json({ error: p.error.flatten() }, 400);
    const found = await messageFor(admin, uid, p.data.message_id);
    if (!found || found.msg.sender_id !== uid) return json({ error: 'Message not found' }, 404);
    if (found.msg.deleted_at) return json({ message: found.msg });
    // The words stay in the sealed history the safety team reads; both people see "Message deleted".
    await admin.from('message_history').insert({ message_id: found.msg.id, conversation_id: found.msg.conversation_id, sender_id: uid, kind: 'delete', previous_body: found.msg.body });
    const { data: msg, error } = await admin.from('messages').update({ body: '', deleted_at: new Date().toISOString(), reactions: {} })
      .eq('id', found.msg.id).select(MESSAGE_COLUMNS).single();
    if (error) return json({ error: 'Could not delete the message' }, 500);
    return json({ message: msg });
  }

  // ---------------------------------------------------------------- edit within 15 minutes
  if (action === 'edit') {
    const p = Edit.safeParse(raw);
    if (!p.success) return json({ error: p.error.flatten() }, 400);
    const found = await messageFor(admin, uid, p.data.message_id);
    if (!found || found.msg.sender_id !== uid || found.msg.deleted_at) return json({ error: 'Message not found' }, 404);
    if (!canEditAt(found.msg.created_at, Date.now())) return json({ error: 'You can edit a message for 15 minutes after sending it.' }, 403);
    const closed = await openFor(admin, uid, found.conv, found.isTeam);
    if (closed) return json({ error: closed }, 403);
    const { count: edits } = await admin.from('message_history').select('id', { count: 'exact', head: true }).eq('sender_id', uid).gte('created_at', hourAgo);
    if ((edits ?? 0) >= MAX_EDITS_PER_HOUR) return json({ error: 'You’re editing messages too quickly. Please try again later.' }, 429);
    const result = moderate(p.data.body);
    if (result.blocked) {
      await admin.from('blocked_attempts').insert({
        sender_id: uid, fundraiser_id: found.conv.fundraiser_id, conversation_id: found.conv.id,
        context: 'message_edit', matched_rules: result.blockRules, masked_excerpt: maskedExcerpt(p.data.body),
      });
      return json({ blocked: true, error: BLOCKED_EXPLANATION }, 422);
    }
    if (!result.text.trim()) return json({ error: 'Message is empty.' }, 400);
    if (result.text === found.msg.body) return json({ message: found.msg, redacted: false });
    await admin.from('message_history').insert({ message_id: found.msg.id, conversation_id: found.msg.conversation_id, sender_id: uid, kind: 'edit', previous_body: found.msg.body });
    const { data: msg, error } = await admin.from('messages').update({
      body: result.text, flags: result.redactRules, status: result.redactRules.length ? 'redacted' : 'delivered', edited_at: new Date().toISOString(),
    }).eq('id', found.msg.id).select(MESSAGE_COLUMNS).single();
    if (error) return json({ error: 'Could not save the change' }, 500);
    return json({ message: msg, redacted: result.redactRules.length > 0 });
  }

  // ---------------------------------------------------------------- react (one emoji per person; null clears it)
  if (action === 'react') {
    const p = React.safeParse(raw);
    if (!p.success) return json({ error: p.error.flatten() }, 400);
    if (p.data.emoji !== null && !isAllowedReaction(p.data.emoji)) return json({ error: 'Pick one of the reactions offered.' }, 400);
    const found = await messageFor(admin, uid, p.data.message_id);
    if (!found || found.msg.deleted_at) return json({ error: 'Message not found' }, 404);
    const closed = await openFor(admin, uid, found.conv, found.isTeam);
    if (closed) return json({ error: closed }, 403);
    if (await overLimit(admin, 'message-react', uid, MAX_REACTIONS_PER_HOUR, HOUR)) return json({ error: 'You’re reacting too quickly. Please try again later.' }, 429);
    const { data: reactions, error } = await admin.rpc('svc_set_reaction', { _mid: found.msg.id, _uid: uid, _emoji: p.data.emoji });
    if (error) return json({ error: 'Could not save the reaction' }, 500);
    return json({ message_id: found.msg.id, reactions: reactions ?? {} });
  }

  if (action !== 'send') return json({ error: 'Unknown action' }, 400);

  // ---------------------------------------------------------------- send
  const parsed = Send.safeParse(raw);
  if (!parsed.success) return json({ error: parsed.error.flatten() }, 400);
  const { body } = parsed.data;

  // Resolve conversation
  let conversationId = parsed.data.conversation_id;
  let fundraiserId = parsed.data.fundraiser_id;
  let isTeam = false;
  let supporterId: string | null = null;
  // Team threads (kind 'team') are the organizer's conversation with the CouponDonation team. Staff write
  // in them from the admin portal (admin-contact); here only the fundraiser's own team can reply.
  let teamThread = false;
  // A person's own thread with the team, not about a fundraiser (Dec 9, 2026).
  let memberThread = false;

  if (conversationId) {
    const { data: conv } = await admin.from('conversations').select('id, fundraiser_id, supporter_id, member_id, status, kind').eq('id', conversationId).maybeSingle();
    if (!conv) return json({ error: 'Conversation not found' }, 404);
    if (conv.member_id) {
      if (conv.member_id !== uid) return json({ error: 'Conversation not found' }, 404);
      if (conv.status === 'blocked' || conv.status === 'removed') return json({ error: 'This conversation has been closed.' }, 403);
      memberThread = true;
      teamThread = true;
    }
  }
  if (conversationId && !memberThread) {
    const { data: conv } = await admin.from('conversations').select('id, fundraiser_id, supporter_id, status, kind').eq('id', conversationId).maybeSingle();
    if (!conv) return json({ error: 'Conversation not found' }, 404);
    fundraiserId = conv.fundraiser_id;
    teamThread = conv.kind === 'team';
    supporterId = teamThread ? null : conv.supporter_id;
    const { data: team } = await admin.rpc('is_fundraiser_team', { _fid: conv.fundraiser_id, _uid: uid });
    isTeam = !!team;
    if (teamThread ? !isTeam : conv.supporter_id !== uid && !isTeam) return json({ error: 'Conversation not found' }, 404);
    if (conv.status === 'blocked' || conv.status === 'removed') return json({ error: 'This conversation has been closed.' }, 403);
  }

  const { data: frRow } = memberThread ? { data: null } : await admin.from('fundraisers').select('id, user_id, status, allow_messages').eq('id', fundraiserId!).maybeSingle();
  // Organizers can answer the team about any fundraiser that isn't archived (e.g. one that was paused or sent back).
  const open = teamThread ? ['active', 'pending', 'paused', 'rejected', 'completed'] : ['active', 'pending'];
  if (!memberThread && (!frRow || !open.includes(frRow.status ?? ''))) return json({ error: 'Fundraiser not found' }, 404);
  // In a person's own thread with the team there is no fundraiser; `fr` stands in with nothing in it.
  const fr = frRow ?? { id: null, user_id: null, status: null, allow_messages: true };

  // Person-level blocks (from profiles) close messages between the two people too.
  if (!teamThread && fr.user_id !== uid && await blockedPair(admin, uid, fr.user_id)) return json({ error: 'You can’t message this person.' }, 403);
  if (supporterId && supporterId !== uid && await blockedPair(admin, uid, supporterId)) return json({ error: 'You can’t message this person.' }, 403);

  if (!conversationId) {
    const { data: team } = await admin.rpc('is_fundraiser_team', { _fid: fr.id, _uid: uid });
    if (team) return json({ error: 'Organizers reply from their inbox.' }, 400);
    if (!fr.allow_messages) return json({ error: 'This organizer is not accepting messages.' }, 403);
  }

  // Rate limits
  const { count: msgCount } = await admin.from('messages').select('id', { count: 'exact', head: true }).eq('sender_id', uid).gte('created_at', hourAgo);
  const { count: blockedCount } = await admin.from('blocked_attempts').select('id', { count: 'exact', head: true }).eq('sender_id', uid).gte('created_at', hourAgo);
  // Combined cap: blocked attempts count toward the same hourly budget, plus a tighter cap on blocked attempts alone.
  if ((msgCount ?? 0) + (blockedCount ?? 0) >= MAX_MESSAGES_PER_HOUR || (blockedCount ?? 0) >= MAX_BLOCKED_PER_HOUR) {
    return json({ error: 'You’re sending messages too quickly. Please try again later.' }, 429);
  }

  // Safety
  const result = moderate(body);
  if (result.blocked) {
    await admin.from('blocked_attempts').insert({
      sender_id: uid, fundraiser_id: fr.id, conversation_id: conversationId ?? null,
      context: 'message', matched_rules: result.blockRules, masked_excerpt: maskedExcerpt(body),
    });
    return json({ blocked: true, error: BLOCKED_EXPLANATION }, 422);
  }
  if (!result.text) return json({ error: 'Message is empty.' }, 400);

  if (!conversationId) {
    const { data: existing } = await admin.from('conversations').select('id, status').eq('fundraiser_id', fr.id).eq('supporter_id', uid).maybeSingle();
    if (existing) {
      if (existing.status === 'blocked' || existing.status === 'removed') return json({ error: 'This conversation has been closed.' }, 403);
      conversationId = existing.id;
    } else {
      const { count: convCount } = await admin.from('conversations').select('id', { count: 'exact', head: true }).eq('supporter_id', uid).gte('created_at', hourAgo);
      if ((convCount ?? 0) >= MAX_NEW_CONVERSATIONS_PER_HOUR) return json({ error: 'You’ve started too many conversations. Please try again later.' }, 429);
      const { data: created, error } = await admin.from('conversations').insert({ fundraiser_id: fr.id, supporter_id: uid }).select('id').single();
      if (error) return json({ error: 'Could not start conversation' }, 500);
      conversationId = created.id;
    }
  }

  // A reply quotes an earlier message from the same conversation (not one that was deleted or removed).
  let replyTo: string | null = null;
  if (parsed.data.reply_to_id) {
    const { data: target } = await admin.from('messages').select('id, conversation_id, status, deleted_at').eq('id', parsed.data.reply_to_id).maybeSingle();
    if (target && target.conversation_id === conversationId && target.status !== 'removed' && !target.deleted_at) replyTo = target.id;
  }

  // Optional reference to the donation/coupon this message is about (donor must own that donation).
  let ref: { ref_donation_id?: string; ref_coupon_id?: string | null; ref_label?: string } = {};
  if (parsed.data.ref_donation_id && fr.id) {
    const { data: dn } = await admin.from('donations').select('id, fundraiser_id, created_at').eq('id', parsed.data.ref_donation_id).maybeSingle();
    const { data: own } = await admin.rpc('_is_donation_donor', { _donation_id: parsed.data.ref_donation_id, _uid: uid });
    if (dn && own && dn.fundraiser_id === fr.id) {
      const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' }).format(new Date(dn.created_at));
      let label = `Donation of ${day}`;
      let couponId: string | null = null;
      if (parsed.data.ref_coupon_id) {
        const { data: cp } = await admin.from('coupons').select('id, donation_id, store_name, value, expected_value').eq('id', parsed.data.ref_coupon_id).maybeSingle();
        if (cp && cp.donation_id === dn.id) { couponId = cp.id; label = `$${Number(cp.value ?? cp.expected_value ?? 0)} ${cp.store_name} coupon · donation of ${day}`; }
      }
      ref = { ref_donation_id: dn.id, ref_coupon_id: couponId, ref_label: label };
    }
  }

  const { data: msg, error: msgErr } = await admin.from('messages').insert({
    conversation_id: conversationId, sender_id: uid, body: result.text, reply_to_id: replyTo,
    flags: result.redactRules, status: result.redactRules.length ? 'redacted' : 'delivered', ...ref,
  }).select(MESSAGE_COLUMNS).single();
  if (msgErr) return json({ error: 'Could not send message' }, 500);

  await admin.from('conversations').update({ last_message_at: msg.created_at }).eq('id', conversationId);
  // Sending reads the conversation; it also brings an archived conversation back (WhatsApp does the same).
  await admin.from('conversation_reads').upsert({ conversation_id: conversationId, user_id: uid, last_read_at: msg.created_at, archived: false });

  // A reply to the CouponDonation team goes to the team's alerts (Admin > Notifications and the team email), not a person.
  if (teamThread) {
    const { data: who } = await admin.from('profiles').select('full_name').eq('user_id', uid).maybeSingle();
    const title = fr.id ? (await admin.from('fundraisers').select('title').eq('id', fr.id).single()).data?.title ?? 'a fundraiser' : '';
    await admin.from('admin_email_events').upsert({ kind: 'team_reply', source_id: msg.id, payload: {
      title, name: who?.full_name?.trim() || (memberThread ? 'Someone' : 'The organizer'), at: msg.created_at, fundraiser_id: fr.id ?? '',
      conversation_id: conversationId, excerpt: result.text.slice(0, 140) } },
      { onConflict: 'kind,source_id', ignoreDuplicates: true });
    return json({ message: msg, redacted: result.redactRules.length > 0 });
  }

  // Queue throttled email notifications for the other side(s), except people who muted this conversation.
  const { data: conv } = await admin.from('conversations').select('supporter_id').eq('id', conversationId).single();
  let recipients: string[] = [];
  if (conv!.supporter_id === uid) {
    const { data: team } = await admin.from('fundraiser_team').select('user_id').eq('fundraiser_id', fr.id).eq('status', 'accepted');
    recipients = Array.from(new Set([fr.user_id, ...(team ?? []).map((t: { user_id: string | null }) => t.user_id)])).filter((x): x is string => !!x && x !== uid);
  } else {
    recipients = [conv!.supporter_id];
  }
  if (recipients.length) {
    const { data: muted } = await admin.from('conversation_reads').select('user_id').eq('conversation_id', conversationId).eq('muted', true).in('user_id', recipients);
    const quiet = new Set((muted ?? []).map((m: { user_id: string }) => m.user_id));
    recipients = recipients.filter((r) => !quiet.has(r));
  }
  if (recipients.length) {
    const scheduled = new Date(Date.now() + 10 * 60_000).toISOString();
    for (const r of recipients) {
      // one pending notification per recipient+conversation; push its time back on new activity
      const { data: pending } = await admin.from('notification_queue').select('id').eq('recipient_user_id', r).eq('ref_id', conversationId).is('sent_at', null).maybeSingle();
      if (pending) await admin.from('notification_queue').update({ scheduled_for: scheduled }).eq('id', pending.id);
      else await admin.from('notification_queue').insert({ recipient_user_id: r, kind: 'message', ref_id: conversationId, fundraiser_id: fr.id, scheduled_for: scheduled });
    }
  }

  return json({ message: msg, redacted: result.redactRules.length > 0 });
});
