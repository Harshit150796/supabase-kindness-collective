// Where the site's emails go out (founder decision, Dec 8, 2026): through Zoho CPaaS (formerly ZeptoMail), Zoho's
// service for automatic email, from the same @coupondonation.com addresses, with replies still reaching the Zoho
// mailboxes. Resend sends any email CPaaS can't (not set up, its daily limit, an error), exactly as before.
// The newsletter (news@, updates@) and outreach (@outreach.coupondonation.com) never use CPaaS: Zoho's rules keep
// bulk and marketing email off it.
// On while the ZEPTOMAIL_TOKEN secret (the CPaaS agent's Send Mail token) is set; remove it and every email goes
// through Resend again. Opens and clicks are never tracked (founder decision, Nov 23, 2026).
// Resend's log never sees CPaaS emails, so each one is written to email_log as it goes out (provider 'cpaas',
// its text saved through redactEmail, so sign-in codes and one-time links are still never stored).
// Pure parts are tested in mailer_test.ts.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { redactEmail } from './email-redact.ts';
import { whereEmail } from './email-exists.ts';

/** CouponDonation's CPaaS account sends through this host (Zoho CPaaS › agent_1 › SMTP/API › API Setup › Host). */
export const CPAAS_HOST = 'cpaas.zoho.in';
const RESEND_URL = 'https://api.resend.com/emails';
const CONTENT_MAX = 200_000;

/** A send in Resend's shape, as every site function already builds it. */
export type MailPayload = {
  from: string; to: string | string[]; subject: string; html?: string; text?: string;
  reply_to?: string | string[]; cc?: string | string[]; bcc?: string | string[]; headers?: Record<string, string>;
};
/** Extra email_log columns for the CPaaS log row (category, sent_by, body, fundraiser_id…), or false when the caller logs it. */
export type LogExtra = Record<string, unknown> | false;

const list = (v: string | string[] | undefined) => (v == null ? [] : Array.isArray(v) ? v : [v]).map((s) => String(s).trim()).filter(Boolean);

/** "CouponDonation <support@coupondonation.com>" → { name, address }. */
export function parseAddress(raw: string): { address: string; name?: string } {
  const m = raw.match(/^\s*"?([^"<]*?)"?\s*<\s*([^>\s]+)\s*>\s*$/);
  if (m) return m[1].trim() ? { address: m[2].toLowerCase(), name: m[1].trim() } : { address: m[2].toLowerCase() };
  return { address: raw.trim().toLowerCase() };
}

/** Only the site's own addresses at coupondonation.com, never the newsletter senders or outreach. */
export function cpaasAllowed(from: string): boolean {
  const a = parseAddress(from).address;
  return /^[a-z0-9._%+-]+@coupondonation\.com$/.test(a) && !/^(news|updates)@/.test(a);
}

/** The same email in CPaaS's shape (POST /v1.1/email). */
export function toCpaas(p: MailPayload) {
  const people = (v: string | string[] | undefined) => list(v).map((x) => ({ email_address: parseAddress(x) }));
  const body: Record<string, unknown> = {
    from: parseAddress(p.from), to: people(p.to), subject: p.subject, track_opens: false, track_clicks: false,
  };
  if (p.html) body.htmlbody = p.html;
  if (p.text) body.textbody = p.text;
  const reply = list(p.reply_to).map(parseAddress);
  if (reply.length) body.reply_to = reply;
  if (list(p.cc).length) body.cc = people(p.cc);
  if (list(p.bcc).length) body.bcc = people(p.bcc);
  if (p.headers && Object.keys(p.headers).length) body.mime_headers = p.headers;
  return body;
}

/** The email_log rows for a CPaaS send, one per recipient, with codes and one-time links hidden. */
export function cpaasLogRows(p: MailPayload, requestId: string, extra: Record<string, unknown> = {}) {
  const r = redactEmail({ subject: p.subject, html: p.html ?? null, text: p.text ?? null });
  const now = new Date().toISOString();
  return list(p.to).map((to, i) => ({
    provider: 'cpaas', provider_id: list(p.to).length > 1 ? `${requestId}#${i}` : requestId, resend_id: null,
    to_email: parseAddress(to).address, from_email: p.from, subject: p.subject.slice(0, 300), category: 'site', last_event: 'sent', sent_at: now,
    opens_tracked: false, reply_to: list(p.reply_to).join(', ') || null,
    content_html: r.html ? r.html.slice(0, CONTENT_MAX) : null, content_text: r.text ? r.text.slice(0, CONTENT_MAX) : null,
    content_state: 'saved', content_saved_at: now, ...extra,
  }));
}

// deno-lint-ignore no-explicit-any
let db: any = null;
// deno-lint-ignore no-explicit-any
const service = (): any => db ??= createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

async function logRows(p: MailPayload, requestId: string, extra: Record<string, unknown>) {
  try {
    const rows = cpaasLogRows(p, requestId, extra);
    for (const row of rows) {
      if (!('to_user_id' in extra)) {
        const { data } = await whereEmail(service().from('profiles').select('user_id'), 'email', row.to_email).limit(1).maybeSingle();
        (row as Record<string, unknown>).to_user_id = (data as { user_id?: string } | null)?.user_id ?? null;
      }
    }
    const { error } = await service().from('email_log').insert(rows);
    if (error) console.error('cpaas log', error.message);
  } catch (e) { console.error('cpaas log', String(e).slice(0, 200)); }
}

/** Send through CPaaS. Returns its request id, or null when it didn't take the email. */
async function sendCpaas(token: string, p: MailPayload): Promise<string | null> {
  try {
    const r = await fetch(`https://${Deno.env.get('ZEPTOMAIL_HOST') || CPAAS_HOST}/v1.1/email`, {
      method: 'POST', signal: AbortSignal.timeout(20_000),
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: token.startsWith('Zoho-enczapikey') ? token : `Zoho-enczapikey ${token}` },
      body: JSON.stringify(toCpaas(p)),
    });
    const raw = await r.text();
    if (!r.ok) { console.error('cpaas send', r.status, raw.slice(0, 300)); return null; }
    const j = JSON.parse(raw || '{}') as { request_id?: string };
    return j.request_id ?? crypto.randomUUID();
  } catch (e) {
    console.error('cpaas send', String(e).slice(0, 200));
    return null;
  }
}

/**
 * Send one site email. Answers like Resend's API (a Response whose JSON has the email's `id`), so callers keep
 * their checks: through CPaaS the id is "cpaas:<request id>" and the email is already in email_log.
 */
export async function postEmail(resendKey: string | undefined, p: MailPayload, log: LogExtra = {}): Promise<Response> {
  const token = Deno.env.get('ZEPTOMAIL_TOKEN');
  if (token && cpaasAllowed(p.from)) {
    const requestId = await sendCpaas(token, p);
    if (requestId) {
      if (log !== false) await logRows(p, requestId, log);
      return new Response(JSON.stringify({ id: `cpaas:${requestId}`, provider: 'cpaas' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
  }
  return fetch(RESEND_URL, { method: 'POST', headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(p) });
}

/** Whether an id from postEmail is a CPaaS send (already logged, nothing to look up at Resend). */
export const isCpaasId = (id: string | null | undefined) => !!id && id.startsWith('cpaas:');
