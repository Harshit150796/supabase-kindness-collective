/**
 * Text messages (founder request, Dec 10, 2026: RingCentral's SMS registration). People opt in only with
 * the optional, unchecked box next to the phone field on the website contact form (ContactClose). This
 * file is the one source for the box, the SMS Terms (/terms#sms), the Privacy Policy (/privacy#sms) and
 * the server: public-submit stores, with every consent, the exact wording the person agreed to.
 * src/lib/legal.ts re-exports it. No imports, so the site can bundle it.
 */
export const SMS_BRAND = 'CouponDonation';
/**
 * The office number (RingCentral, founder request Dec 10, 2026): people call or text it, texts come
 * from it, and STOP or HELP go to it. Every page shows it (footer, menu, /contact, legal pages).
 */
export const SMS_NUMBER = '+1 (888) 268-3674';
export const SMS_NUMBER_TEL = '+18882683674';
export const SMS_MAX_PER_WEEK = 10;
/** What we text about, as listed in the SMS Terms. */
export const SMS_TYPES = [
  'replies to messages you send us',
  'updates about your account, fundraisers and donations',
  'promotional offers and news, such as giving drives',
] as const;

/** The wording on the page now. Changing the box's words means adding a new version below. */
export const SMS_CONSENT_VERSION = '2026-12-10';

/**
 * Every wording ever shown, by version, so a stored consent always points at what the person saw.
 * Never edit or remove one: add a new version and point SMS_CONSENT_VERSION at it.
 * "Privacy Policy" and "Terms & Conditions" are links on the page.
 */
export const SMS_CONSENT_TEXTS: Readonly<Record<string, string>> = {
  '2026-12-10': 'By checking this box, you agree to receive text messages from CouponDonation related to replies to your messages, updates about your account, fundraisers and donations, and promotional offers at the phone number provided above. You may reply STOP to opt out at any time. Reply HELP to +1 (888) 268-3674 for assistance. Message and data rates may apply. Message frequency will vary, up to 10 messages per week. Learn more on our Privacy Policy page and Terms & Conditions.',
};

export const SMS_CONSENT_TEXT = SMS_CONSENT_TEXTS[SMS_CONSENT_VERSION];

/** The words in the box that link to the two policies, in the order they appear. */
export const SMS_CONSENT_LINKS = [
  { text: 'Privacy Policy', href: '/privacy#sms' },
  { text: 'Terms & Conditions', href: '/terms#sms' },
] as const;

/** Where a person can agree to texts. Stored with each consent. */
export const SMS_CONSENT_SOURCES = ['contact_form'] as const;
export type SmsConsentSource = (typeof SMS_CONSENT_SOURCES)[number];

export const SMS_PHONE_NEEDED = 'Add your mobile number to get text messages, or uncheck the text message box.';
