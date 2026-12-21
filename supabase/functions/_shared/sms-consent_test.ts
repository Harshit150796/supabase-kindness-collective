// Text messages (founder request, Dec 10, 2026): what RingCentral's SMS registration asks of the website.
// These checks keep the SMS Terms, the Privacy Policy wording and the contact form's consent box in place.
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  SMS_BRAND, SMS_CONSENT_LINKS, SMS_CONSENT_TEXT, SMS_CONSENT_TEXTS, SMS_CONSENT_VERSION, SMS_MAX_PER_WEEK, SMS_NUMBER,
  SMS_NUMBER_TEL, SMS_TYPES,
} from './sms-consent.ts';

const root = new URL('../../../', import.meta.url);
const read = (path: string) => Deno.readTextFileSync(new URL(path, root));

Deno.test('the consent box says everything the registration asks for', () => {
  const text = SMS_CONSENT_TEXT;
  assertEquals(text, SMS_CONSENT_TEXTS[SMS_CONSENT_VERSION]);
  assert(text.startsWith(`By checking this box, you agree to receive text messages from ${SMS_BRAND} related to `));
  assert(text.includes('at the phone number provided above.'));
  assert(text.includes('You may reply STOP to opt out at any time.'));
  assert(text.includes(`Reply HELP to ${SMS_NUMBER} for assistance.`));
  assert(text.includes('Message and data rates may apply.'));
  assert(text.includes(`Message frequency will vary, up to ${SMS_MAX_PER_WEEK} messages per week.`));
  assert(text.endsWith('Learn more on our Privacy Policy page and Terms & Conditions.'));
  // It names every kind of text the Terms list, promotions included.
  assert(text.includes('replies to your messages') && text.includes('updates about your account, fundraisers and donations') && text.includes('promotional offers'));
  assertEquals(SMS_TYPES.length, 3);
  assertEquals(SMS_NUMBER_TEL, `+1${SMS_NUMBER.replace(/\D/g, '').slice(1)}`);
});

Deno.test('every stored wording is kept, and each has both policy links', () => {
  for (const [version, text] of Object.entries(SMS_CONSENT_TEXTS)) {
    assert(/^\d{4}-\d{2}-\d{2}/.test(version), version);
    for (const link of SMS_CONSENT_LINKS) assert(text.includes(link.text), `${version}: ${link.text}`);
    assert(text.length >= 50 && text.length <= 2000, version);
  }
  assertEquals(SMS_CONSENT_LINKS.map((link) => link.href), ['/privacy#sms', '/terms#sms']);
});

Deno.test('the box is optional, unchecked, separate, below the phone field and beside the email box', () => {
  const form = read('src/components/layout/ContactClose.tsx');
  const box = read('src/components/layout/SmsConsentBox.tsx');
  assert(form.includes('const [smsOptIn, setSmsOptIn] = useState(false);'), 'starts unchecked');
  assert(!/\brequired[=\s{]/.test(box) && !box.includes('aria-required'), 'never required');
  assert(box.includes('type="checkbox"') && box.includes('SMS_CONSENT_TEXT'));
  assert(box.includes('target="_blank"') && box.includes('rel="noopener noreferrer"'), 'policy links keep the form');
  // Both optional boxes sit together at the end of the form and look alike (founder request, Dec 11, 2026).
  // The phone field stays above them: the words say "the phone number provided above".
  const phone = form.indexOf('id="contact-phone"');
  const group = form.indexOf('<fieldset className="contact-optin">');
  const updates = form.indexOf('id="contact-updates"');
  const sms = form.indexOf('<SmsConsentBox');
  assert(phone > 0 && phone < group && group < updates && updates < sms, 'one group, below the phone field');
  assert(sms < form.indexOf('</fieldset>', group) && form.indexOf('</fieldset>', group) < form.indexOf('className="contact-send"'), 'right before Send');
  assert(form.includes('className="contact-check"') && box.includes('className="contact-check"'), 'the two boxes look alike');
  assert(SMS_CONSENT_TEXT.includes('the phone number provided above'));
  assert(form.includes('validateContact(fields, { smsConsent: smsOptIn })'));
  assert(form.includes('sms_consent: smsOptIn') && form.includes('sms_consent_version: smsOptIn ? SMS_CONSENT_VERSION : null'));
  const rules = read('src/lib/contactForm.ts');
  assert(rules.includes('else if (smsConsent && !fields.phone.trim()) errors.phone = SMS_PHONE_NEEDED;'));
});

Deno.test('the Terms carry the full SMS Terms and Conditions', () => {
  const terms = read('src/pages/Terms.tsx');
  assert(terms.includes("id: 'sms'") && terms.includes("title: 'SMS Terms and Conditions'"));
  for (const part of [
    'SMS consent communication.', 'will not be shared with third parties or affiliates for marketing purposes',
    'Types of SMS communications.', 'Reply STOP to opt out of SMS messaging from {SMS_BRAND} at any time.',
    'Message frequency.', 'up to {SMS_MAX_PER_WEEK} SMS messages per week',
    'Potential fees for SMS messaging.', 'domestically or internationally',
    'Opt-in method.', 'in one way only: by checking the optional text message box on the contact form',
    'Opt-out method.', 'Reply STOP to any SMS message', 'text STOP to <SmsNumber />', 'emailing <SupportEmail />',
    'Help.', 'reply with the keyword HELP to <SmsNumber />',
    'Additional options.', 'you can choose not to check the SMS consent box',
    'Standard messaging disclosures.', 'Message and data rates may apply.', 'You can opt out at any time by texting "STOP".',
    'For assistance, text "HELP" or visit our', 'Message frequency may vary.', 'Carriers are not liable for delayed or undelivered messages.',
  ]) assert(terms.includes(part), part);
  // Section 1 of the Terms names the policies; the SMS section links to the Privacy Policy's text section.
  assert(terms.includes('<DocLink to="/privacy#sms">'));
});

Deno.test('the Privacy Policy never shares text message consent', () => {
  const privacy = read('src/pages/Privacy.tsx');
  for (const part of [
    'No mobile opt-in or text message consent will be shared with third parties or affiliates.',
    // RingCentral's exact sentence (TCR case, Dec 15, 2026), word for word, in both places.
    'third parties or affiliates. No mobile information will be shared with third parties/affiliates for marketing/promotional purposes. RingCentral is a service provider',
    'No mobile information will be shared with third parties/affiliates for marketing/promotional purposes. We never sell or rent your phone number.',
    'Text messaging originator opt-in data and consent will not be shared with any third parties.',
    'all of the categories above exclude text messaging originator opt-in data and consent',
    'RingCentral (text messages', '<DocLink to="/terms#sms">SMS Terms and Conditions</DocLink>', "id: 'sms'",
  ]) assert(privacy.includes(part), part);
  const legal = read('src/lib/legal.ts');
  assert(legal.includes("PRIVACY_UPDATED = 'December 21, 2026'") && legal.includes("LEGAL_UPDATED = 'December 10, 2026'"));
  // Links such as /terms#sms open at the section.
  assert(read('src/components/legal/LegalPage.tsx').includes('scrollIntoView'));
});

Deno.test('consent is stored as proof and only with a phone number', () => {
  const fn = read('supabase/functions/public-submit/index.ts');
  assert(fn.includes('if (smsConsent && !phone) fieldErrors.phone = [SMS_PHONE_NEEDED];'));
  assert(fn.includes('Object.hasOwn(SMS_CONSENT_TEXTS, smsVersion)'), 'only wording we showed');
  assert(fn.includes("admin.from('sms_consents').insert({") && fn.includes('consent_text: smsText'));
  assert(fn.includes('sms_consent: smsConsent, sms_consent_at: smsAt, sms_consent_version: smsVersion'));
  const sql = read('supabase/migrations/20261210180000_sms_consent.sql');
  assert(sql.includes('ALTER TABLE public.sms_consents ENABLE ROW LEVEL SECURITY;'));
  assert(sql.includes('REVOKE ALL ON public.sms_consents FROM PUBLIC, anon, authenticated, service_role;'));
  assert(sql.includes('GRANT SELECT ON public.sms_consents TO authenticated;'));
  assert(sql.includes('GRANT SELECT, INSERT, DELETE ON public.sms_consents TO service_role;'), 'no updates');
  assert(sql.includes('CHECK (NOT sms_consent OR (phone IS NOT NULL'));
  assert(read('src/pages/admin/AdminContactMessages.tsx').includes("b.eq('sms_consent', true)"));
});
