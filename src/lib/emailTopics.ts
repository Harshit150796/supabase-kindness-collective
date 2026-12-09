// Shapes and labels for the admin email log (admin_email_log, email_topic() in the database).

export type EmailRow = {
  id: string; sent_at: string; to_email: string; to: { user_id: string; name?: string | null; email?: string | null } | null; from_email: string | null;
  subject: string | null; category: 'site' | 'team' | 'outreach'; topic?: string | null; last_event: string | null; fundraiser: { id: string; title: string } | null;
  sent_by: { name?: string | null; email?: string | null } | null; body: string | null;
  delivered_at?: string | null; opened_at?: string | null; clicked_at?: string | null; problem_at?: string | null;
  /** Whether opens were tracked when it went out (Resend's switch, and HTML to carry the pixel). */
  opens_tracked?: boolean;
  /** Whether its text is saved (or it was written by the team), so the viewer can show it at once. */
  has_content?: boolean;
  /** Which service sent it: Resend reports delivery; Zoho CPaaS (since Dec 8, 2026) doesn't report it to us yet;
   * 'zoho' is an email someone wrote in a Zoho mailbox (logged from its hidden copy, Dec 9, 2026). */
  provider?: 'resend' | 'cpaas' | 'zoho';
  /** The sending address alone ("support@coupondonation.com"). */
  from_address?: string | null;
  cc?: string | null;
  /** The first words of the email (or of what the team wrote). */
  snippet?: string | null;
  /** How many files were attached. */
  attachments?: number;
  /** Zoho copies: true when the receiving server confirmed coupondonation.com sent it; null when it couldn't tell. */
  verified?: boolean | null;
};

/** A person's (or an address's) whole email history, summed up (admin_email_log with _user or _to). */
export type EmailContact = {
  person: { user_id: string; name?: string | null; email?: string | null; username?: string | null } | null;
  email: string | null; total: number; first_at: string | null; last_at: string | null; opened: number; problem: number; from_team: number; replies: number;
  fundraisers: { id: string; title: string; status: string | null }[]; suppressed: boolean;
};

/** Which mailbox or service an email came from, in plain words. */
export function sentThrough(e: Pick<EmailRow, 'provider' | 'from_address' | 'category'>) {
  if (e.provider === 'zoho') return `Zoho Mail (${e.from_address ?? 'a team mailbox'})`;
  if (e.provider === 'cpaas') return 'Zoho CPaaS (the site’s automatic email)';
  return e.category === 'outreach' ? 'Resend (church outreach)' : 'Resend';
}

/** What each email is about (email_topic() in the database). */
export const TOPICS: Array<[string, string]> = [
  ['all', 'All topics'], ['family', 'Coupons to families'], ['donor', 'Donor receipts and updates'], ['fundraiser', 'Fundraiser updates'],
  ['account', 'Sign-in and account'], ['messages', 'Message notices'], ['team', 'Written by the team'], ['alerts', 'Alerts to the team'],
  ['outreach', 'Church outreach'], ['other', 'Other'],
];
export const topicLabel = (t?: string | null) => TOPICS.find(([k]) => k === t)?.[1] ?? 'Other';

