// Replies in the admin portal (founder request, Nov 16, 2026). Mail that people send to the team reaches
// Resend's receiving address (the support mailbox forwards a copy to INBOX_ADDRESS); admin-dispatch copies it
// into email_inbox every 5 minutes so Admin > Emails > Inbox can show it. Plain text only, capped, never HTML.
// Emails written in the Zoho mailboxes (founder request, Dec 9, 2026): a Zoho outgoing rule BCCs every email
// our people send to SENT_LOG_ADDRESS; syncSentCopies files each one in email_log (provider 'zoho') with who
// sent it to whom, cc, the email itself (inline pictures included, codes and one-time links hidden) and the
// names of attachments, so Admin > Emails shows them beside the site's own emails. Only copies the receiving
// server confirms came from coupondonation.com are marked verified; ones it says failed are dropped.
import { redactEmail } from './email-redact.ts';
// deno-lint-ignore no-explicit-any
type Db = any;

/** Where the support mailbox forwards a copy of incoming mail. */
export const INBOX_ADDRESS = 'inbox@outreach.coupondonation.com';
const UNSUBSCRIBE_ADDRESS = 'unsubscribe@outreach.coupondonation.com';
/** Where the Zoho outgoing rule sends a hidden copy (BCC) of every email our people send. */
export const SENT_LOG_ADDRESS = 'sent-log@outreach.coupondonation.com';
const HTML_MAX = 1_500_000;
const BODY_MAX = 20_000;
const ADDR = /[\w.!#$%&'*+/=?^`{|}~-]+@[\w-]+(?:\.[\w-]+)+/g;

export type Received = { id?: string; from?: string | null; to?: string[] | string | null; subject?: string | null; text?: string | null; html?: string | null; created_at?: string | null };
/** A received email as GET /emails/receiving/:id answers (Resend, Dec 2026). */
export type ReceivedFull = Received & {
  cc?: string[] | null; bcc?: string[] | null; reply_to?: string[] | null; received_for?: string[] | null; message_id?: string | null;
  headers?: Record<string, string> | null; authentication?: { spf?: string; dkim?: string; dmarc?: string } | null;
  attachments?: { filename?: string | null; content_type?: string | null; content_disposition?: string | null; content_id?: string | null; size?: number | null }[] | null;
};
export type InboxRow = { resend_id: string; from_email: string; from_name: string | null; to_email: string | null; subject: string | null; body: string; received_at: string };

const addrs = (v: string[] | string | null | undefined) => (Array.isArray(v) ? v : v ? [v] : []).flatMap((x) => String(x).toLowerCase().match(ADDR) ?? []);

/** Readable text from an HTML email: tags and scripts removed, entities decoded, blank runs collapsed. */
export function htmlToText(html: string): string {
  return html.replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>(?!\n)/gi, '\n').replace(/<\/(p|div|tr|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Whether a received message belongs in the team inbox (cheap check on the list item, before reading it). */
export function wanted(m: Received): boolean {
  const from = addrs(m.from)[0] ?? '';
  if (!m.id || !from) return false;
  // Opt-outs from church outreach are handled by the outreach itself.
  if (addrs(m.to).includes(UNSUBSCRIBE_ADDRESS)) return false;
  // Bounce notices and our own automatic mail are not replies.
  if (/^(mailer-daemon|postmaster|no-?reply|notifications)@/.test(from)) return false;
  if (/@(outreach\.)?coupondonation\.com$/.test(from)) return false;
  return true;
}

/** The row to store for one received message, or null when it isn't a reply for the team. */
export function toInboxRow(m: Received): InboxRow | null {
  if (!wanted(m)) return null;
  const from = addrs(m.from)[0];
  const name = String(m.from ?? '').replace(/<[^>]*>/g, '').replace(/["']/g, '').trim();
  const text = (m.text ?? '').trim() || htmlToText(m.html ?? '');
  const to = addrs(m.to).find((a) => a !== INBOX_ADDRESS) ?? addrs(m.to)[0] ?? null;
  return {
    resend_id: m.id!, from_email: from, from_name: name && !name.includes('@') ? name.slice(0, 120) : null, to_email: to,
    subject: (m.subject ?? '').replace(/\s+/g, ' ').trim().slice(0, 300) || null,
    body: text.replace(/\r\n?/g, '\n').slice(0, BODY_MAX), received_at: m.created_at ?? new Date().toISOString(),
  };
}

async function get(path: string, key: string) {
  const r = await fetch(`https://api.resend.com${path}`, { headers: { Authorization: `Bearer ${key}` } });
  if (!r.ok) throw new Error(`Resend ${path.split('?')[0]} ${r.status}`);
  return await r.json();
}

/** Copy new received mail into email_inbox. At most `max` new messages a run; a failure never stops the dispatcher. */
export async function syncInbox(db: Db, key: string | undefined, max = 15) {
  if (!key) return { skipped: 'no key' };
  try {
    const list = (await get('/emails/receiving?limit=50', key)) as { data?: Received[] };
    const items = (list.data ?? []).filter(wanted);
    if (!items.length) return { new: 0 };
    const { data: have } = await db.from('email_inbox').select('resend_id').in('resend_id', items.map((m) => m.id));
    const known = new Set(((have ?? []) as { resend_id: string }[]).map((r) => r.resend_id));
    let added = 0;
    for (const m of items.filter((x) => !known.has(x.id!)).slice(0, max)) {
      const full = (await get(`/emails/receiving/${m.id}`, key)) as Received;
      const row = toInboxRow({ ...m, ...full, id: m.id });
      if (!row) continue;
      const { data: p } = await db.from('profiles').select('user_id').ilike('email', row.from_email.replace(/[%_\\]/g, '\\$&')).limit(1).maybeSingle();
      const { error } = await db.from('email_inbox').upsert({ ...row, from_user_id: p?.user_id ?? null }, { onConflict: 'resend_id', ignoreDuplicates: true });
      if (!error) added++;
      await new Promise((done) => setTimeout(done, 300));
    }
    return { new: added };
  } catch (e) {
    console.error('inbox sync', e);
    return { error: String(e).slice(0, 200) };
  }
}

// ---------------------------------------------------------------- sent copies from the Zoho mailboxes
const OURS = /@coupondonation\.com$/;
const OUR_ANY = /@(outreach\.)?coupondonation\.com$/;
/** Church outreach subjects (outreach repo: "Question about {church}" and its follow-up). */
const OUTREACH_SUBJECT = /^(re:\s*)?question about /i;

/** Whether a received message is a hidden copy of an email one of our mailboxes sent (cheap, on the list item). */
export function isSentCopy(m: ReceivedFull): boolean {
  const from = addrs(m.from)[0] ?? '';
  if (!m.id || !OURS.test(from) || /^(mailer-daemon|postmaster|no-?reply|notifications)@/.test(from)) return false;
  const forWhom = addrs(m.received_for);
  if (forWhom.length) return forWhom.includes(SENT_LOG_ADDRESS);
  // No envelope details: a copy the support mailbox forwarded (of mail sent to us) is addressed only to us.
  const to = [...addrs(m.to), ...addrs(m.cc)].filter((a) => a !== SENT_LOG_ADDRESS && a !== INBOX_ADDRESS);
  return to.some((a) => !OUR_ANY.test(a)) || addrs(m.to).includes(SENT_LOG_ADDRESS);
}

/** pass / fail / unknown, from the receiving server's checks. A forged "from us" fails DMARC. */
export function copyVerdict(m: ReceivedFull): 'pass' | 'fail' | 'unknown' {
  const a = m.authentication;
  if (!a) return 'unknown';
  if (a.dmarc === 'pass' || a.dkim === 'pass') return 'pass';
  if (a.dmarc === 'fail') return 'fail';
  return 'unknown';
}

export type SentCopyRow = {
  provider: 'zoho'; provider_id: string; to_email: string; from_email: string; subject: string | null; category: 'team' | 'outreach';
  last_event: 'sent'; sent_at: string; opens_tracked: false; reply_to: string | null; cc_emails: string | null;
  content_html: string | null; content_text: string | null; content_state: 'saved'; content_saved_at: string;
  attachments: { filename: string; content_type: string | null; size: number | null }[] | null; verified: boolean | null;
};

/** Removes inline pictures from an email that is too big to keep whole. */
const dropInlineImages = (html: string) => html.replace(/(<img\b[^>]*?\ssrc=")data:[^"]+(")/gi, '$1$2');

/**
 * The email_log rows for one sent copy: one per recipient outside the team (to and cc), with the email as it
 * went out. Outreach subjects to someone with an account are re-filed as team emails by the caller.
 */
export function toSentCopyRows(m: ReceivedFull, now = new Date().toISOString()): SentCopyRow[] {
  if (!isSentCopy(m)) return [];
  const verdict = copyVerdict(m);
  if (verdict === 'fail') return [];
  // Only people outside the team: emails between our own mailboxes stay out of the log.
  const to = [...new Set(addrs(m.to).filter((a) => !OUR_ANY.test(a)))];
  const cc = [...new Set(addrs(m.cc).filter((a) => !OUR_ANY.test(a) && !to.includes(a)))];
  const people = [...to, ...cc];
  if (!people.length) return [];
  const subject = (m.subject ?? '').replace(/\s+/g, ' ').trim().slice(0, 300) || null;
  let html = m.html ?? null;
  if (html && html.length > HTML_MAX) html = dropInlineImages(html);
  if (html && html.length > HTML_MAX) html = null;
  const r = redactEmail({ subject, html, text: (m.text ?? '').trim() || (m.html ? htmlToText(m.html) : null) });
  const fromHeader = (m.headers?.from ?? m.headers?.From ?? '').trim();
  const from = fromHeader && addrs(fromHeader)[0] === addrs(m.from)[0] ? fromHeader : String(m.from ?? '').trim();
  const date = Date.parse(m.headers?.date ?? m.headers?.Date ?? '');
  const sentAt = Number.isNaN(date) ? (m.created_at ?? now) : new Date(date).toISOString();
  const files = (m.attachments ?? []).filter((f) => !(f.content_id && (f.content_disposition ?? 'inline') === 'inline' && (f.content_type ?? '').startsWith('image/')))
    .map((f) => ({ filename: (f.filename ?? 'attachment').slice(0, 200), content_type: f.content_type ?? null, size: typeof f.size === 'number' ? f.size : null }));
  const key = (m.message_id ?? '').trim() || m.id!;
  return people.map((addr, i) => ({
    provider: 'zoho', provider_id: `${key}#${i}`, to_email: addr, from_email: from.slice(0, 300), subject,
    category: subject && OUTREACH_SUBJECT.test(subject) ? 'outreach' : 'team',
    last_event: 'sent', sent_at: sentAt, opens_tracked: false,
    reply_to: addrs(m.reply_to).join(', ') || null, cc_emails: cc.length ? cc.join(', ') : null,
    content_html: r.html, content_text: r.text ? r.text.slice(0, 200_000) : null, content_state: 'saved', content_saved_at: now,
    attachments: files.length ? files : null, verified: verdict === 'pass' ? true : null,
  }));
}

/**
 * Copy new sent copies into email_log. Outreach-looking subjects to someone with an account are filed as
 * team emails (outreach only reaches strangers). At most `max` new copies a run; never stops the dispatcher.
 */
export async function syncSentCopies(db: Db, key: string | undefined, max = 20) {
  if (!key) return { skipped: 'no key' };
  try {
    const list = (await get('/emails/receiving?limit=100', key)) as { data?: ReceivedFull[] };
    const items = (list.data ?? []).filter((m) => { const f = addrs(m.from)[0] ?? ''; return !!m.id && OURS.test(f); });
    if (!items.length) return { new: 0 };
    const { data: seen } = await db.from('email_sent_copies').select('resend_id').in('resend_id', items.map((m) => m.id));
    const known = new Set(((seen ?? []) as { resend_id: string }[]).map((r) => r.resend_id));
    let added = 0, skipped = 0;
    for (const m of items.filter((x) => !known.has(x.id!)).slice(0, max)) {
      const full = (await get(`/emails/receiving/${m.id}`, key)) as ReceivedFull;
      const rows = toSentCopyRows({ ...m, ...full, id: m.id });
      if (rows.length) {
        const { data: have } = await db.from('email_log').select('provider_id').eq('provider', 'zoho').in('provider_id', rows.map((r) => r.provider_id));
        const dup = new Set(((have ?? []) as { provider_id: string }[]).map((r) => r.provider_id));
        const fresh = rows.filter((r) => !dup.has(r.provider_id));
        if (fresh.length) {
          const emails = [...new Set([...fresh.map((r) => r.to_email), addrs(fresh[0].from_email)[0]])];
          const { data: ppl } = await db.from('profiles').select('user_id, email').in('email', emails);
          const byEmail = new Map(((ppl ?? []) as { user_id: string; email: string }[]).map((p) => [String(p.email).toLowerCase(), p.user_id]));
          const sender = byEmail.get(addrs(fresh[0].from_email)[0] ?? '') ?? null;
          const out = fresh.map((r) => {
            const uid = byEmail.get(r.to_email) ?? null;
            return { ...r, to_user_id: uid, sent_by: sender, category: uid && r.category === 'outreach' ? 'team' : r.category };
          });
          const { error } = await db.from('email_log').insert(out);
          if (error) { console.error('sent copy', error.message); continue; }
          added += out.length;
        }
      } else skipped++;
      await db.from('email_sent_copies').upsert({ resend_id: m.id, logged: rows.length > 0 }, { onConflict: 'resend_id', ignoreDuplicates: true });
      await new Promise((done) => setTimeout(done, 300));
    }
    return { new: added, skipped };
  } catch (e) {
    console.error('sent copies', e);
    return { error: String(e).slice(0, 200) };
  }
}
