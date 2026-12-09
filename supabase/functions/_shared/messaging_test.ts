// Premium messages (founder request, Dec 9, 2026): the inbox's pure rules and the server's guard rails.
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { bigEmoji, dayLabel, filterInbox, initials, linkParts, listTime, previewLine, reactionSummary, seenByOther, threadItems, type InboxRow, type ThreadMessage } from '../../../src/lib/messaging.ts';
import { canEditAt, EDIT_WINDOW_MS, EMOJI_GROUPS, isAllowedReaction, QUICK_REACTIONS } from './message-rules.ts';

const root = new URL('../../../', import.meta.url);
const read = (path: string) => Deno.readTextFileSync(new URL(path, root));
const now = new Date(2026, 11, 9, 15, 0); // Wed Dec 9, 2026, 3 pm local
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const msg = (id: string, sender: string, created_at: string, extra: Partial<ThreadMessage> = {}): ThreadMessage =>
  ({ id, conversation_id: 'c', sender_id: sender, body: id, flags: [], status: 'delivered', created_at, ...extra });

Deno.test('times read like a messaging app', () => {
  // Newer ICU puts a narrow no-break space before AM/PM.
  assertEquals(listTime(at(9, 9, 41), now).replace(/\s/g, ' '), '9:41 AM');
  assertEquals(listTime(at(8, 22), now), 'Yesterday');
  assertEquals(listTime(at(5, 10), now), 'Sat');
  assertEquals(listTime(at(1, 10), now), 'Dec 1');
  assertEquals(listTime(new Date(2025, 10, 3).toISOString(), now), '11/3/25');
  assertEquals(dayLabel(at(9, 1), now), 'Today');
  assertEquals(dayLabel(at(8, 23), now), 'Yesterday');
  assertEquals(dayLabel(at(4, 12), now), 'Friday');
  assertEquals(dayLabel(at(2, 12), now), 'December 2');
  assertEquals(dayLabel(new Date(2025, 11, 25).toISOString(), now), 'December 25, 2025');
});

Deno.test('a conversation gets day labels, joined groups and one "new messages" line', () => {
  const list = [
    msg('a', 'me', at(8, 10, 0)), msg('b', 'me', at(8, 10, 2)), msg('c', 'them', at(8, 10, 3)),
    msg('d', 'them', at(9, 9, 0)), msg('e', 'them', at(9, 9, 1)), msg('f', 'them', at(9, 9, 30)),
  ];
  const items = threadItems(list, 'me', at(9, 8, 0), now);
  assertEquals(items.map((i) => i.type === 'message' ? `${i.message.id}${i.first ? '<' : ''}${i.last ? '>' : ''}` : i.type === 'day' ? i.label : `new${i.count}`),
    ['Yesterday', 'a<', 'b>', 'c<>', 'Today', 'new3', 'd<', 'e>', 'f<>']);
  // Nothing new: no line.
  assertEquals(threadItems(list, 'me', at(9, 12, 0), now).some((i) => i.type === 'unread'), false);
});

Deno.test('reactions are counted per emoji, mine marked, most used first', () => {
  const r = reactionSummary({ u1: '👍', me: '❤️', u2: '❤️', u3: '😂' }, 'me');
  assertEquals(r.map((x) => [x.emoji, x.count, x.mine]), [['❤️', 2, true], ['👍', 1, false], ['😂', 1, false]]);
  assertEquals(reactionSummary(null, 'me'), []);
});

Deno.test('only one to three emoji, alone, are shown large', () => {
  assert(bigEmoji('❤️'));
  assert(bigEmoji('🙏🙏'));
  assert(bigEmoji(' 👨‍👩‍👧 🎉 '));
  assertEquals(bigEmoji('🎉🎉🎉🎉'), false);
  assertEquals(bigEmoji('Thank you 🙏'), false);
  assertEquals(bigEmoji('12'), false);
});

Deno.test('links are found without swallowing the full stop after them', () => {
  assertEquals(linkParts('See https://coupondonation.com/f/abc. Thanks'), [
    { text: 'See ' }, { text: 'https://coupondonation.com/f/abc', href: 'https://coupondonation.com/f/abc' }, { text: '. Thanks' }]);
  assertEquals(linkParts('www.example.org'), [{ text: 'www.example.org', href: 'https://www.example.org' }]);
  assertEquals(linkParts('no links here'), [{ text: 'no links here' }]);
});

const row = (id: string, extra: Partial<InboxRow> = {}): InboxRow => ({
  id, kind: 'supporter', status: 'open', role: 'organizer', last_message_at: at(9, 1), created_at: at(1, 1),
  fundraiser: { id: 'f', title: 'Groceries for the Lopez family', unique_slug: 'x' }, other: { id: 'o', name: 'Maria L.' }, people: null,
  last: { id: 'm', sender_id: 'o', mine: false, body: 'Thank you so much', deleted: false, created_at: at(9, 1) },
  unread: 0, my_read_at: null, other_read_at: null, pinned: false, muted: false, archived: false, closed: null, ...extra,
});

Deno.test('inbox filters, search and order', () => {
  const rows = [row('old', { last_message_at: at(1, 1) }), row('pin', { pinned: true, last_message_at: at(2, 1) }), row('new', { unread: 2 }),
    row('arch', { archived: true }), row('archNew', { archived: true, unread: 1, role: 'supporter' })];
  assertEquals(filterInbox(rows, 'all', '').map((r) => r.id), ['pin', 'new', 'archNew', 'old']);
  assertEquals(filterInbox(rows, 'unread', '').map((r) => r.id), ['new', 'archNew']);
  assertEquals(filterInbox(rows, 'archived', '').map((r) => r.id), ['arch', 'archNew']);
  assertEquals(filterInbox(rows, 'supporting', '').map((r) => r.id), ['archNew']);
  assertEquals(filterInbox(rows, 'all', 'lopez maria').length, 4);
  assertEquals(filterInbox(rows, 'all', 'rent').length, 0);
});

Deno.test('previews and "Seen"', () => {
  assertEquals(previewLine(row('a'), 'me'), 'Thank you so much');
  assertEquals(previewLine(row('a', { last: { id: 'm', sender_id: 'me', mine: true, body: 'Hi\nthere', deleted: false, created_at: at(9, 1) } }), 'me'), 'You: Hi there');
  assertEquals(previewLine(row('a', { last: { id: 'm', sender_id: 'o', mine: false, body: '', deleted: true, created_at: at(9, 1) } }), 'me'), 'Message deleted');
  assert(seenByOther(msg('x', 'me', at(9, 9)), at(9, 10)));
  assertEquals(seenByOther(msg('x', 'me', at(9, 11)), at(9, 10)), false);
  assertEquals(seenByOther(msg('x', 'me', at(9, 9), { pending: 'sending' }), at(9, 10)), false);
  assertEquals(initials('Maria Lopez'), 'ML');
  assertEquals(initials('Cher'), 'C');
});

Deno.test('reactions come only from the site’s list; edits only within 15 minutes', () => {
  for (const e of QUICK_REACTIONS) assert(isAllowedReaction(e), e);
  assert(EMOJI_GROUPS.every((g) => g.emojis.every(([e]) => isAllowedReaction(e))));
  for (const bad of ['<script>', 'hello', '', null, 42, '🖕']) assertEquals(isAllowedReaction(bad), false, String(bad));
  const sent = new Date(2026, 11, 9, 12, 0).toISOString();
  assert(canEditAt(sent, Date.parse(sent) + EDIT_WINDOW_MS));
  assertEquals(canEditAt(sent, Date.parse(sent) + EDIT_WINDOW_MS + 1), false);
});

Deno.test('edits are moderated, deletions keep a sealed copy, and browsers still cannot write', () => {
  const fn = read('supabase/functions/send-message/index.ts');
  const edit = fn.slice(fn.indexOf("if (action === 'edit')"), fn.indexOf("if (action === 'react')"));
  assert(edit.includes('moderate(') && edit.includes('blocked_attempts') && edit.includes('canEditAt('), 'edit path');
  assert(edit.includes("kind: 'edit'"), 'edit history');
  const del = fn.slice(fn.indexOf("if (action === 'delete')"), fn.indexOf("if (action === 'edit')"));
  assert(del.includes("kind: 'delete'") && del.includes('previous_body: found.msg.body'), 'delete history');
  assert(fn.includes('isAllowedReaction(') && fn.includes("rpc('svc_set_reaction'"), 'reactions');
  assert(fn.includes(".eq('muted', true)"), 'muted people get no email');
  const sql = read('supabase/migrations/20261209170000_premium_messages.sql');
  assert(/REVOKE ALL ON public\.message_history FROM PUBLIC, anon, authenticated/.test(sql), 'history is sealed');
  assert(/REVOKE ALL ON FUNCTION public\.svc_set_reaction\(uuid, uuid, text\) FROM PUBLIC, anon, authenticated/.test(sql), 'reaction writer is server-only');
  assert(/REVOKE ALL ON FUNCTION public\.message_person\(uuid, uuid\) FROM PUBLIC, anon, authenticated/.test(sql), 'person lookup is server-only');
  assert(!/GRANT\s+(INSERT|UPDATE|DELETE|ALL)[^;]*public\.messages[^;]*authenticated/i.test(sql), 'no browser writes to messages');
  // The inbox page never writes messages itself.
  for (const f of ['src/pages/Messages.tsx', 'src/hooks/useThread.ts', 'src/hooks/useInbox.ts']) {
    assertEquals(/from\('messages'\)\.(insert|update|delete|upsert)/.test(read(f)), false, f);
  }
});
