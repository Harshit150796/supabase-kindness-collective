// Replies in the admin portal (founder request, Nov 16, 2026).
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { htmlToText, INBOX_ADDRESS, toInboxRow, wanted } from './email-inbox.ts';

const root = new URL('../../../', import.meta.url);
const read = (path: string) => Deno.readTextFileSync(new URL(path, root));

Deno.test('a reply is stored as capped plain text with who sent it', () => {
  const row = toInboxRow({ id: 'r1', from: 'Maria Gomez <Maria@Example.com>', to: [INBOX_ADDRESS, 'support@coupondonation.com'], subject: ' Re:  You’re live ', text: 'Thank you!\r\nI shared it.', created_at: '2026-11-16T12:00:00Z' })!;
  assertEquals(row.from_email, 'maria@example.com');
  assertEquals(row.from_name, 'Maria Gomez');
  assertEquals(row.to_email, 'support@coupondonation.com');
  assertEquals(row.subject, 'Re: You’re live');
  assertEquals(row.body, 'Thank you!\nI shared it.');
  const html = toInboxRow({ id: 'r2', from: 'a@b.org', to: INBOX_ADDRESS, html: '<style>p{}</style><p>Hello &amp; thanks</p><script>alert(1)</script><div>Bye</div>' })!;
  assertEquals(html.body, 'Hello & thanks\n\nBye'.replace('\n\n', '\n'));
  assertEquals(html.from_name, null);
  assertEquals(toInboxRow({ id: 'r3', from: 'a@b.org', to: INBOX_ADDRESS, text: 'x'.repeat(50_000) })!.body.length, 20_000);
});

Deno.test('opt-outs, bounce notices and our own mail stay out of the inbox', () => {
  assertEquals(wanted({ id: '1', from: 'a@church.org', to: 'unsubscribe@outreach.coupondonation.com' }), false);
  assertEquals(wanted({ id: '2', from: 'MAILER-DAEMON@mx.google.com', to: INBOX_ADDRESS }), false);
  assertEquals(wanted({ id: '3', from: 'CouponDonation <notifications@coupondonation.com>', to: INBOX_ADDRESS }), false);
  assertEquals(wanted({ id: '4', from: 'hello@outreach.coupondonation.com', to: INBOX_ADDRESS }), false);
  assertEquals(wanted({ from: 'a@b.org', to: INBOX_ADDRESS }), false);
  assertEquals(wanted({ id: '5', from: 'a@b.org', to: INBOX_ADDRESS }), true);
  assertEquals(htmlToText('a<br>b'), 'a\nb');
});

Deno.test('the dispatcher copies replies, only staff can read them, and the body is never rendered as HTML', () => {
  assert(read('supabase/functions/admin-dispatch/index.ts').includes('syncInbox(admin, key)'));
  const contact = read('supabase/functions/admin-contact/index.ts');
  for (const action of ["'inbox'", "'inbox_set'"]) assert(contact.includes(`action === ${action}`));
  assert(contact.indexOf("teamRpc(req, 'is_admin_staff'") < contact.indexOf("action === 'inbox'"));
  const ui = read('src/components/admin/emails/EmailInbox.tsx');
  assertEquals(ui.includes('dangerouslySetInnerHTML'), false);
});

// Emails written in the Zoho mailboxes (founder request, Dec 9, 2026).
import { copyVerdict, isSentCopy, SENT_LOG_ADDRESS, toSentCopyRows } from './email-inbox.ts';

Deno.test('a hidden copy of a mailbox email becomes one log row per recipient, as it went out', () => {
  const copy = {
    id: 'rc1', from: 'hello@coupondonation.com', to: ['pastor@church.org'], cc: ['office@church.org', SENT_LOG_ADDRESS], received_for: [SENT_LOG_ADDRESS],
    subject: 'Question about Grace Church', html: '<p>Hello <img src="data:image/png;base64,AAAA"> https://coupondonation.com/f/x?token=abc</p>', text: 'Hello',
    headers: { from: 'Harshit Agrawal <hello@coupondonation.com>', date: 'Wed, 09 Dec 2026 15:23:00 +0000' }, message_id: '<m1@zoho.in>',
    authentication: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    attachments: [{ filename: 'logo.png', content_type: 'image/png', content_disposition: 'inline', content_id: 'logo', size: 900 }, { filename: 'flyer.pdf', content_type: 'application/pdf', content_disposition: 'attachment', content_id: null, size: 52000 }],
  };
  const rows = toSentCopyRows(copy, '2026-12-09T16:00:00.000Z');
  assertEquals(rows.map((r) => r.to_email), ['pastor@church.org', 'office@church.org']);
  assertEquals(rows[0].provider_id, '<m1@zoho.in>#0');
  assertEquals(rows[0].from_email, 'Harshit Agrawal <hello@coupondonation.com>');
  assertEquals(rows[0].sent_at, '2026-12-09T15:23:00.000Z');
  assertEquals(rows[0].category, 'outreach');
  assertEquals(rows[0].cc_emails, 'office@church.org');
  assertEquals(rows[0].verified, true);
  assertEquals(rows[0].attachments, [{ filename: 'flyer.pdf', content_type: 'application/pdf', size: 52000 }]);
  assert(rows[0].content_html!.includes('data:image/png;base64,AAAA'), 'inline pictures are kept');
  assert(rows[0].content_html!.includes('token=[hidden]'), 'one-time links are hidden');
});

Deno.test('only real copies from our mailboxes are logged', () => {
  const base = { id: 'x', from: 'support@coupondonation.com', to: ['maria@gmail.com'], subject: 'Checking in', text: 'Hi' };
  assertEquals(isSentCopy({ ...base, received_for: [SENT_LOG_ADDRESS] }), true);
  // A copy the support mailbox forwarded to the inbox is mail sent to us, not by us.
  assertEquals(isSentCopy({ ...base, received_for: ['inbox@outreach.coupondonation.com'] }), false);
  assertEquals(isSentCopy({ ...base, from: 'maria@gmail.com', received_for: [SENT_LOG_ADDRESS] }), false);
  assertEquals(isSentCopy({ ...base, from: 'hello@outreach.coupondonation.com', received_for: [SENT_LOG_ADDRESS] }), false);
  assertEquals(isSentCopy({ ...base, to: ['support@coupondonation.com'] }), false);
  // Forged "from us" mail fails DMARC and is dropped; unchecked mail is kept but not marked verified.
  assertEquals(copyVerdict({ ...base, authentication: { dmarc: 'fail', dkim: 'fail' } }), 'fail');
  assertEquals(toSentCopyRows({ ...base, received_for: [SENT_LOG_ADDRESS], authentication: { dmarc: 'fail', dkim: 'fail' } }), []);
  assertEquals(toSentCopyRows({ ...base, received_for: [SENT_LOG_ADDRESS], authentication: null })[0].verified, null);
  assertEquals(toSentCopyRows({ ...base, received_for: [SENT_LOG_ADDRESS] })[0].category, 'team');
  // Emails between our own mailboxes aren't logged; a colleague in cc is left out of the rows.
  assertEquals(toSentCopyRows({ ...base, to: ['srikanth@coupondonation.com'], received_for: [SENT_LOG_ADDRESS] }), []);
  assertEquals(toSentCopyRows({ ...base, cc: ['srikanth@coupondonation.com'], received_for: [SENT_LOG_ADDRESS] }).map((r) => r.to_email), ['maria@gmail.com']);
  assert(read('supabase/functions/admin-dispatch/index.ts').includes('syncSentCopies(admin, key)'));
});
