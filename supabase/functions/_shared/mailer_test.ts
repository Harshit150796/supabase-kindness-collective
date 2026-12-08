// Site emails through Zoho CPaaS, Resend as backup (founder decision, Dec 8, 2026).
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { CPAAS_HOST, cpaasAllowed, cpaasLogRows, parseAddress, postEmail, toCpaas } from './mailer.ts';
import { renderOtpEmail, EMAIL_SENDER, NOTIFY_SENDER } from './email-layout.ts';

const root = new URL('../../../', import.meta.url);
const read = (path: string) => Deno.readTextFileSync(new URL(path, root));

Deno.test('the API host is the one the CPaaS console shows for this account', () => {
  assertEquals(CPAAS_HOST, 'cpaas.zoho.in');
});

Deno.test('addresses are read the way the site writes them', () => {
  assertEquals(parseAddress('CouponDonation <support@coupondonation.com>'), { address: 'support@coupondonation.com', name: 'CouponDonation' });
  assertEquals(parseAddress('"CouponDonation Team" <Support@CouponDonation.com>'), { address: 'support@coupondonation.com', name: 'CouponDonation Team' });
  assertEquals(parseAddress(' ana@gmail.com '), { address: 'ana@gmail.com' });
});

Deno.test('only the site’s own senders use CPaaS; the newsletter and outreach never do', () => {
  assert(cpaasAllowed(NOTIFY_SENDER.from));
  assert(cpaasAllowed(EMAIL_SENDER.from));
  assert(cpaasAllowed('CouponDonation Team <support@coupondonation.com>'));
  for (const no of ['CouponDonation <news@coupondonation.com>', 'updates@coupondonation.com', 'CouponDonation <hello@outreach.coupondonation.com>', 'someone@gmail.com']) {
    assertEquals(cpaasAllowed(no), false, no);
  }
});

Deno.test('an email keeps its sender, reply-to, copies and both parts, with tracking off', () => {
  const b = toCpaas({ from: 'CouponDonation <support@coupondonation.com>', to: ['a@x.com'], reply_to: 'support@coupondonation.com', bcc: ['support@coupondonation.com'],
    subject: 'Your fundraiser is live', html: '<p>Hi</p>', text: 'Hi', headers: { 'List-Unsubscribe': '<https://coupondonation.com/u>' } });
  assertEquals(b.from, { address: 'support@coupondonation.com', name: 'CouponDonation' });
  assertEquals(b.to, [{ email_address: { address: 'a@x.com' } }]);
  assertEquals(b.reply_to, [{ address: 'support@coupondonation.com' }]);
  assertEquals(b.bcc, [{ email_address: { address: 'support@coupondonation.com' } }]);
  assertEquals([b.htmlbody, b.textbody, b.track_opens, b.track_clicks], ['<p>Hi</p>', 'Hi', false, false]);
  assertEquals(b.mime_headers, { 'List-Unsubscribe': '<https://coupondonation.com/u>' });
  // The sign-in code stays plain text: no HTML part.
  const otp = renderOtpEmail({ code: '418273', expiresInMinutes: 10 });
  const c = toCpaas({ from: EMAIL_SENDER.from, to: 'a@x.com', subject: otp.subject, text: otp.text });
  assertEquals('htmlbody' in c, false);
});

Deno.test('the admin log keeps the email with the code hidden, marked as sent through CPaaS', () => {
  const otp = renderOtpEmail({ code: '418273', expiresInMinutes: 10 });
  const [row] = cpaasLogRows({ from: EMAIL_SENDER.from, to: ['Ana@Gmail.com'], subject: otp.subject, text: otp.text }, 'req-1', { to_user_id: null });
  assertEquals([row.provider, row.provider_id, row.to_email, row.category, row.last_event, row.opens_tracked, row.content_state], ['cpaas', 'req-1', 'ana@gmail.com', 'site', 'sent', false, 'saved']);
  assertEquals(String(row.content_text).includes('418273'), false);
  const team = cpaasLogRows({ from: 'x <support@coupondonation.com>', to: ['a@x.com', 'b@x.com'], subject: 'Hi', text: 'Hi' }, 'req-2', { category: 'team' });
  assertEquals(team.map((r) => [r.provider_id, r.category]), [['req-2#0', 'team'], ['req-2#1', 'team']]);
});

Deno.test('without the CPaaS secret every email goes to Resend exactly as before', async () => {
  Deno.env.delete('ZEPTOMAIL_TOKEN');
  const real = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = ((url: string) => { calls.push(String(url)); return Promise.resolve(new Response('{"id":"r1"}', { status: 200 })); }) as typeof fetch;
  try {
    const r = await postEmail('KEY', { from: NOTIFY_SENDER.from, to: ['a@x.com'], subject: 'Hi', text: 'Hi' });
    assertEquals(await r.json(), { id: 'r1' });
    assertEquals(calls, ['https://api.resend.com/emails']);
  } finally { globalThis.fetch = real; }
});

Deno.test('every site email goes through the shared sender; the newsletter keeps Resend', () => {
  for (const f of ['notify-dispatch/index.ts', 'send-password-reset/index.ts', 'email-unsubscribe/index.ts', 'public-submit/index.ts', 'send-otp/index.ts', 'coupon-secrets/index.ts',
    'fundraiser-actions/index.ts', '_shared/account-emails.ts', '_shared/owner-alerts.ts', 'impact-dispatch/index.ts', 'admin-dispatch/index.ts', 'admin-contact/index.ts']) {
    const src = read(`supabase/functions/${f}`);
    assert(src.includes('postEmail('), f);
    assertEquals(/fetch\(\s*['"]https:\/\/api\.resend\.com\/emails['"]\s*,\s*\{\s*method/.test(src), false, `${f} still posts to Resend directly`);
  }
  assert(read('supabase/functions/send-newsletter/index.ts').includes('https://api.resend.com/emails'));
  // Team emails are logged once: by the sender through CPaaS, by admin-contact through Resend.
  const admin = read('supabase/functions/admin-contact/index.ts');
  assertEquals(admin.split('if (!isCpaasId(').length - 1, 2);
});
