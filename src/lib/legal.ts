import { supabase } from '@/integrations/supabase/client';
import { SMS_NUMBER, SMS_NUMBER_TEL } from '../../supabase/functions/_shared/sms-consent.ts';

/**
 * One place for the legal pages' shared facts. Bump LEGAL_VERSION whenever the Terms or Privacy Policy
 * change materially: people then accept the new version at their next sign-in, and it is recorded in
 * public.legal_acceptances.
 */
export const LEGAL_VERSION = '2026-12-10';
export const LEGAL_UPDATED = 'December 10, 2026';
/** The Privacy Policy's own date when it changes without a new version (Dec 10, 2026: text messages;
 * Dec 11, 2026: a phone number is now asked for when someone starts a fundraiser; Dec 21, 2026: RingCentral's
 * exact no-sharing sentence for the SMS registration). */
export const PRIVACY_UPDATED = 'December 21, 2026';
export const COMPANY = 'CouponDonation Inc.';
export const COMPANY_FORM = 'a Delaware corporation';
export const LEGAL_EMAIL = 'support@coupondonation.com';
/** The company's postal address for legal notices. Add it here and every legal page shows it. */
export const MAILING_ADDRESS: string | null = null;

// Text messages (Dec 10, 2026): the SMS Terms, the Privacy Policy and the contact form's consent box
// read these; the server stores the same wording with each consent.
/** The office number for calls and texts, shown on every page (footer, menu, /contact, legal pages). */
export const LEGAL_PHONE = SMS_NUMBER;
export const LEGAL_PHONE_TEL = SMS_NUMBER_TEL;
/** The company's second line (founder request, Dec 11, 2026), shown on /contact. Texts go to LEGAL_PHONE. */
export const OFFICE_PHONE = '+1 (315) 549-0997';
export const OFFICE_PHONE_TEL = '+13155490997';
export {
  SMS_BRAND, SMS_CONSENT_LINKS, SMS_CONSENT_TEXT, SMS_CONSENT_VERSION, SMS_MAX_PER_WEEK, SMS_NUMBER, SMS_NUMBER_TEL,
  SMS_PHONE_NEEDED, SMS_TYPES,
} from '../../supabase/functions/_shared/sms-consent.ts';

export type AgreementContext = 'sign-up' | 'sign-in' | 'google' | 'apply-account' | 'fundraiser-submit' | 'card-donation';

const PENDING_KEY = 'cd_pending_agreement';

/**
 * Remembers that the person pressed a button showing the agreement notice, so the acceptance is
 * recorded once their sign-in completes (including Google's, which can leave and come back).
 */
export function markAgreement(context: AgreementContext) {
  try { sessionStorage.setItem(PENDING_KEY, JSON.stringify({ context, version: LEGAL_VERSION, at: Date.now() })); } catch { /* private mode */ }
}

/** Records an acceptance for this person. Never blocks or fails the flow it's part of. */
export async function recordAgreement(userId: string, context: AgreementContext, fundraiserId?: string | null) {
  try {
    await supabase.from('legal_acceptances' as never).upsert(
      { user_id: userId, terms_version: LEGAL_VERSION, context, fundraiser_id: fundraiserId ?? null } as never,
      { onConflict: 'user_id,terms_version,context,fundraiser_id', ignoreDuplicates: true },
    );
  } catch { /* the table may not exist yet */ }
}

/** Called when a session starts: records a pending acceptance from the last half hour, then clears it. */
export async function flushAgreement(userId: string) {
  let pending: { context?: AgreementContext; version?: string; at?: number } | null = null;
  try { pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) || 'null'); sessionStorage.removeItem(PENDING_KEY); } catch { return; }
  if (!pending?.context || pending.version !== LEGAL_VERSION || Date.now() - (pending.at ?? 0) > 30 * 60_000) return;
  await recordAgreement(userId, pending.context);
}
