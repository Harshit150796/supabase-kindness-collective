import type { ReactNode } from 'react';
import { SMS_CONSENT_LINKS, SMS_CONSENT_TEXT } from '@/lib/legal';

// The consent wording exactly as stored on the server, with its two policy links. The links open in a
// new tab so nothing typed in the form is lost.
const WORDS: ReactNode[] = (() => {
  const parts: ReactNode[] = [];
  let rest = SMS_CONSENT_TEXT;
  for (const link of SMS_CONSENT_LINKS) {
    const at = rest.indexOf(link.text);
    if (at < 0) continue;
    parts.push(rest.slice(0, at));
    parts.push(
      <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer"
        className="font-medium text-foreground underline underline-offset-4 hover:text-primary">
        {link.text}<span className="sr-only"> (opens in a new tab)</span>
      </a>,
    );
    rest = rest.slice(at + link.text.length);
  }
  parts.push(rest);
  return parts;
})();

/**
 * The optional text message box (RingCentral's SMS registration, Dec 10, 2026). It sits right after
 * the phone field, starts unchecked, is never required, and is separate from the email updates box.
 */
export function SmsConsentBox({ id, checked, onChange, describedBy }: {
  id: string; checked: boolean; onChange: (checked: boolean) => void; describedBy?: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <input id={id} name="sms_consent" type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)}
        aria-describedby={describedBy} className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[hsl(var(--primary))]" />
      <label htmlFor={id} className="cursor-pointer text-sm leading-relaxed text-foreground/80" data-sms-consent>
        {WORDS}
      </label>
    </div>
  );
}
