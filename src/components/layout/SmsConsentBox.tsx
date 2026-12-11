import type { ReactNode } from 'react';
import { SMS_CONSENT_LINKS, SMS_CONSENT_TEXT, SMS_NUMBER } from '@/lib/legal';

// The phone number never breaks across two lines (same words, one unbreakable piece).
const unbroken = (text: string, key: string): ReactNode[] => {
  const at = text.indexOf(SMS_NUMBER);
  if (at < 0) return [text];
  return [text.slice(0, at), <span key={key} className="whitespace-nowrap">{SMS_NUMBER}</span>, text.slice(at + SMS_NUMBER.length)];
};

// The consent wording exactly as stored on the server, with its two policy links. The links open in a
// new tab so nothing typed in the form is lost.
const WORDS: ReactNode[] = (() => {
  const parts: ReactNode[] = [];
  let rest = SMS_CONSENT_TEXT;
  for (const link of SMS_CONSENT_LINKS) {
    const at = rest.indexOf(link.text);
    if (at < 0) continue;
    parts.push(...unbroken(rest.slice(0, at), `${link.href}-number`));
    parts.push(
      <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer"
        className="whitespace-nowrap font-medium text-foreground underline underline-offset-4 hover:text-primary">
        {link.text}<span className="sr-only"> (opens in a new tab)</span>
      </a>,
    );
    rest = rest.slice(at + link.text.length);
  }
  parts.push(...unbroken(rest, 'end-number'));
  return parts;
})();

/** The box's title. The consent words below it are exactly SMS_CONSENT_TEXT, the version stored. */
export const SMS_OPT_IN_TITLE = 'Send me text messages';

/**
 * The optional text message box (RingCentral's SMS registration, Dec 10, 2026). It starts unchecked, is
 * never required, and is separate from the email updates box. Since Dec 11, 2026 (founder request) it
 * sits with that box in the form's "Stay in touch" group, below the phone field, and looks the same.
 */
export function SmsConsentBox({ id, checked, onChange, describedBy }: {
  id: string; checked: boolean; onChange: (checked: boolean) => void; describedBy?: string;
}) {
  return (
    <div className="contact-check-row">
      <input id={id} name="sms_consent" type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)}
        aria-describedby={describedBy} className="contact-check" />
      <label htmlFor={id} className="contact-check-label">
        <span className="contact-check-title">{SMS_OPT_IN_TITLE}</span>
        <span className="contact-check-text" data-sms-consent>{WORDS}</span>
      </label>
    </div>
  );
}
