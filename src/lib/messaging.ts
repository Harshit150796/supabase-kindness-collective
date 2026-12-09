// Messages (founder request, Dec 9, 2026): the pure parts of the inbox, tested in
// supabase/functions/_shared/messaging_test.ts. No '@/' imports, so Deno can run the tests.
import { GROUP_GAP_MS } from '../../supabase/functions/_shared/message-rules.ts';

export type Person = { id: string; name: string; avatar_url?: string | null; username?: string | null; team?: boolean };
export type FundraiserCard = {
  id: string; title: string; unique_slug: string | null; category?: string | null; status?: string | null;
  cover_photo_url?: string | null; fundraiser_images?: { image_url: string; is_primary?: boolean | null; display_order?: number | null }[] | null;
};
export type InboxRow = {
  /** 'member': the person's own thread with the CouponDonation team, not about a fundraiser (Dec 9, 2026). */
  id: string; kind: 'supporter' | 'team'; status: string; role: 'supporter' | 'organizer' | 'member';
  last_message_at: string; created_at: string;
  fundraiser: FundraiserCard | null; other: Person; people: Record<string, Person> | null;
  last: { id: string; sender_id: string; mine: boolean; body: string; deleted: boolean; created_at: string } | null;
  unread: number; my_read_at: string | null; other_read_at: string | null;
  pinned: boolean; muted: boolean; archived: boolean; closed: 'closed' | 'blocked' | 'fundraiser' | null;
};
export type ThreadMessage = {
  id: string; conversation_id: string; sender_id: string; body: string; flags: string[]; status: string; created_at: string;
  ref_label?: string | null; reply_to_id?: string | null; edited_at?: string | null; deleted_at?: string | null;
  reactions?: Record<string, string> | null;
  /** On the sender's own screen only, until the server answers. */
  pending?: 'sending' | 'failed';
};

// Module-level formatters (one per format; building them per render is slow).
const TIME = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
const WEEKDAY_SHORT = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
const WEEKDAY_LONG = new Intl.DateTimeFormat('en-US', { weekday: 'long' });
const MONTH_DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const MONTH_DAY_LONG = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' });
const FULL_DATE = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const SHORT_DATE = new Intl.DateTimeFormat('en-US', { month: 'numeric', day: 'numeric', year: '2-digit' });
const STAMP = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** Whole calendar days between two moments, in the reader's own time zone. */
export function daysApart(a: Date, b: Date): number {
  return Math.round((startOfDay(b) - startOfDay(a)) / 86_400_000);
}

/** "9:41 AM" */
export const timeOfDay = (iso: string) => TIME.format(new Date(iso));
/** "Wednesday, December 9, 2026 at 9:41 AM", for tooltips. */
export const fullStamp = (iso: string) => STAMP.format(new Date(iso));

/** The time beside a conversation: today's time, "Yesterday", a weekday this week, then a date. */
export function listTime(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const days = daysApart(d, now);
  if (days <= 0) return TIME.format(d);
  if (days === 1) return 'Yesterday';
  if (days < 7) return WEEKDAY_SHORT.format(d);
  if (d.getFullYear() === now.getFullYear()) return MONTH_DAY.format(d);
  return SHORT_DATE.format(d);
}

/** The label between days in a conversation: "Today", "Yesterday", "Monday", "December 2", "December 2, 2025". */
export function dayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const days = daysApart(d, now);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return WEEKDAY_LONG.format(d);
  if (d.getFullYear() === now.getFullYear()) return MONTH_DAY_LONG.format(d);
  return FULL_DATE.format(d);
}

export type ThreadItem =
  | { type: 'day'; key: string; label: string }
  | { type: 'unread'; key: string; count: number }
  | { type: 'message'; key: string; message: ThreadMessage; first: boolean; last: boolean };

/**
 * A conversation as it is drawn: a label at each new day, a "new messages" line before the first one the
 * reader hasn't seen, and each message marked as the first or last of its group (the same person, less than
 * five minutes apart, same day), so bubbles join up and the photo shows once per group.
 */
export function threadItems(messages: ThreadMessage[], me: string, unreadSince: string | null, now = new Date()): ThreadItem[] {
  const out: ThreadItem[] = [];
  const since = unreadSince ? Date.parse(unreadSince) : null;
  const fresh = (m: ThreadMessage) => m.sender_id !== me && !m.pending && !m.deleted_at && since !== null && Date.parse(m.created_at) > since;
  const firstUnread = since === null ? -1 : messages.findIndex(fresh);
  const unreadCount = firstUnread < 0 ? 0 : messages.slice(firstUnread).filter(fresh).length;
  let lastDay = '';
  messages.forEach((m, i) => {
    const day = new Date(m.created_at).toDateString();
    if (day !== lastDay) { out.push({ type: 'day', key: `day-${day}`, label: dayLabel(m.created_at, now) }); lastDay = day; }
    if (i === firstUnread) out.push({ type: 'unread', key: 'unread', count: unreadCount });
    const prev = messages[i - 1], next = messages[i + 1];
    const joins = (a?: ThreadMessage, b?: ThreadMessage) => !!a && !!b && a.sender_id === b.sender_id
      && new Date(a.created_at).toDateString() === new Date(b.created_at).toDateString()
      && Math.abs(Date.parse(b.created_at) - Date.parse(a.created_at)) < GROUP_GAP_MS;
    const first = !joins(prev, m) || i === firstUnread;
    const last = !joins(m, next) || i + 1 === firstUnread;
    out.push({ type: 'message', key: m.id, message: m, first, last });
  });
  return out;
}

/** Reactions counted per emoji, most used first (ties keep the order people reacted in). */
export function reactionSummary(reactions: Record<string, string> | null | undefined, me: string) {
  const counts = new Map<string, { emoji: string; count: number; mine: boolean; people: string[] }>();
  for (const [uid, emoji] of Object.entries(reactions ?? {})) {
    const row = counts.get(emoji) ?? { emoji, count: 0, mine: false, people: [] };
    row.count++; row.people.push(uid); if (uid === me) row.mine = true;
    counts.set(emoji, row);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count);
}

const EMOJI_RE = /\p{Extended_Pictographic}/u;
const SEGMENTER = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
/** One to three emoji and nothing else: shown large, without a bubble (like WhatsApp and iMessage). */
export function bigEmoji(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 40 || !SEGMENTER) return false;
  const parts = [...SEGMENTER.segment(t)].map((s) => s.segment).filter((s) => s.trim());
  return parts.length >= 1 && parts.length <= 3 && parts.every((p) => EMOJI_RE.test(p));
}

export type TextPart = { text: string; href?: string };
const LINK_RE = /\b((?:https?:\/\/|www\.)[^\s<>"']+[^\s<>"'.,;:!?)\]])/gi;
/** Text with its web links found (http, https and www. only), so they can be shown as links. */
export function linkParts(text: string): TextPart[] {
  const out: TextPart[] = [];
  let at = 0;
  for (const m of text.matchAll(LINK_RE)) {
    const i = m.index ?? 0;
    if (i > at) out.push({ text: text.slice(at, i) });
    const raw = m[0];
    out.push({ text: raw, href: raw.toLowerCase().startsWith('www.') ? `https://${raw}` : raw });
    at = i + raw.length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out.length ? out : [{ text }];
}

/** The line under a conversation's name. */
export function previewLine(row: Pick<InboxRow, 'last' | 'people' | 'kind'>, me: string): string {
  const last = row.last;
  if (!last) return 'No messages yet';
  if (last.deleted) return last.mine ? 'You deleted a message' : 'Message deleted';
  const body = last.body.replace(/\s+/g, ' ').trim();
  if (last.mine) return `You: ${body}`;
  return body;
}

/** Whether a conversation matches the search box (name, fundraiser, last message). */
export function matchesSearch(row: InboxRow, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [row.other?.name, row.fundraiser?.title, row.last?.deleted ? '' : row.last?.body].filter(Boolean).join(' ').toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

export type InboxFilter = 'all' | 'unread' | 'organizing' | 'supporting' | 'archived';
/** Pinned first, then newest; archived conversations only in Archived (unless a new message is waiting). */
export function filterInbox(rows: InboxRow[], filter: InboxFilter, query: string): InboxRow[] {
  return rows
    .filter((r) => {
      if (filter === 'archived') return r.archived;
      if (r.archived && r.unread === 0) return false;
      if (filter === 'unread') return r.unread > 0;
      if (filter === 'organizing') return r.role === 'organizer';
      if (filter === 'supporting') return r.role === 'supporter';
      return true;
    })
    .filter((r) => matchesSearch(r, query))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.last_message_at) - Date.parse(a.last_message_at));
}

/** "Seen" under my last message, once the other side read after it was sent. */
export function seenByOther(message: ThreadMessage, otherReadAt: string | null): boolean {
  return !!otherReadAt && !message.pending && Date.parse(otherReadAt) >= Date.parse(message.created_at);
}

/** Two letters for a photo-less person ("Maria Lopez" → "ML"). */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  return ((words[0][0] ?? '') + (words.length > 1 ? words[words.length - 1][0] ?? '' : '')).toUpperCase();
}
