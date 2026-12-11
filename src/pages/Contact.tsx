import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { SEO, breadcrumbJsonLd } from '@/components/SEO';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { LineReveal, Reveal } from '@/components/ui/editorial-motion';
import { COMPANY, COMPANY_FORM, LEGAL_EMAIL, LEGAL_PHONE, LEGAL_PHONE_TEL, OFFICE_PHONE, OFFICE_PHONE_TEL } from '@/lib/legal';

const PARTNER_EMAIL = 'connect@coupondonation.com';
const inline = 'font-medium text-foreground underline underline-offset-4 hover:text-primary';

/** One way to reach us: what it is for, then the number or address itself, large and tappable. */
function Reach({ label, href, value, className = '', children }: { label: string; href: string; value: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <div className={className}>
      <dt className="text-base text-muted-foreground">{label}</dt>
      <dd className="mt-1.5">
        <a href={href}
          className="font-display text-[clamp(1.5rem,7.6vw,1.875rem)] leading-[1.15] text-foreground underline decoration-foreground/20 decoration-1 underline-offset-[0.18em] transition-colors hover:text-primary hover:decoration-primary sm:text-[2.25rem] lg:text-[2.5rem]">
          {value}
        </a>
      </dd>
      {children && <dd className="mt-2 text-base leading-relaxed text-muted-foreground">{children}</dd>}
    </div>
  );
}

function Way({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-display text-[1.75rem] font-normal leading-tight text-foreground">{title}</dt>
      <dd className="mt-3 space-y-2 text-base leading-relaxed text-muted-foreground">{children}</dd>
    </div>
  );
}

/**
 * Every way to reach the team on one page (founder request, Dec 10, 2026). Since Dec 11, 2026 (founder
 * request) the top shows all four directly: the toll-free number for calls and texts, the office line,
 * support@ and connect@. Below them: the contact form (the footer's ContactClose, which carries the
 * optional text box), quick answers and the company. Numbers come from src/lib/legal.ts.
 */
export default function Contact() {
  return (
    <div className="min-h-dvh bg-background">
      <SEO
        title="Contact Us: Call, Text or Email the Team"
        description={`Call or text CouponDonation at ${LEGAL_PHONE}, email ${LEGAL_EMAIL}, or send us a message. A person on our team replies.`}
        path="/contact"
        jsonLd={breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'Contact', path: '/contact' }])}
      />
      <Navbar />
      <main>
        <section className="pb-14 pt-10 md:pb-24 md:pt-36">
          <div className="container mx-auto max-w-5xl px-4">
            <LineReveal>
              <h1 className="font-display text-[2.75rem] font-normal leading-[1.02] text-foreground sm:text-5xl md:text-7xl">Talk to a person.</h1>
            </LineReveal>
            <Reveal delay={0.08}>
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground md:text-xl">
                Questions about a donation, a fundraiser or your account? Call, text or email the CouponDonation team. We help people in the United States.
              </p>
            </Reveal>

            <Reveal delay={0.14} className="mt-12 md:mt-16">
              {/* Phones fill the first column and emails the second, so each row lines up on wide screens
                  and a phone reads the numbers first. */}
              <dl className="grid gap-x-12 gap-y-10 md:grid-flow-col md:grid-cols-2 md:grid-rows-[auto_auto] md:gap-y-12">
                <Reach label="Call or text, toll-free" href={`tel:${LEGAL_PHONE_TEL}`} value={<span className="whitespace-nowrap">{LEGAL_PHONE}</span>}>
                  <a href={`sms:${LEGAL_PHONE_TEL}`} className={inline}>Send a text</a>
                </Reach>
                <Reach label="Call our office" href={`tel:${OFFICE_PHONE_TEL}`} value={<span className="whitespace-nowrap">{OFFICE_PHONE}</span>} />
                <Reach label="Email support" href={`mailto:${LEGAL_EMAIL}`} value={<>support@<wbr />coupondonation.com</>}>
                  A person on our team replies, usually within one working day.
                </Reach>
                <Reach label="Email partnerships" href={`mailto:${PARTNER_EMAIL}`} value={<>connect@<wbr />coupondonation.com</>}>
                  For churches, nonprofits and community groups. <Link to="/partners" className={inline}>Partner with us</Link>
                </Reach>
              </dl>
              <p className="mt-10 max-w-2xl text-sm leading-relaxed text-muted-foreground md:mt-12">
                Message and data rates may apply when you text us. To get texts from us, check the text message box on the form below; reply STOP to opt out at any time or HELP for help. See our <Link to="/terms#sms" className={inline}>SMS terms</Link>.
              </p>
            </Reveal>
          </div>
        </section>

        <section aria-label="More ways to get help" className="bg-[hsl(var(--primary-97))] py-14 md:py-20">
          <div className="container mx-auto max-w-5xl px-4">
            <dl className="grid gap-x-10 gap-y-10 sm:grid-cols-3">
              <Way title="Send a message">
                <p><a href="#contact" className={inline}>Use the form below</a></p>
                <p>It goes straight to our support team, and you get a confirmation by email.</p>
              </Way>
              <Way title="Quick answers">
                <p><Link to="/faq" className={inline}>Read the FAQ</Link></p>
                <p>How giving, coupons and fundraisers work on CouponDonation.</p>
              </Way>
              <Way title="Company">
                <p>{COMPANY}, {COMPANY_FORM}.</p>
                <p>We serve people in the United States.</p>
              </Way>
            </dl>
            <p className="mt-12 max-w-3xl text-base leading-relaxed text-muted-foreground">
              Please never send card numbers, coupon codes or PINs by phone, text, email or the form.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
