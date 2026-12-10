import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareText, Phone } from 'lucide-react';
import { SEO, breadcrumbJsonLd } from '@/components/SEO';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { LineReveal, Reveal } from '@/components/ui/editorial-motion';
import { Button } from '@/components/ui/button';
import { COMPANY, COMPANY_FORM, LEGAL_EMAIL, LEGAL_PHONE, LEGAL_PHONE_TEL } from '@/lib/legal';

const PARTNER_EMAIL = 'connect@coupondonation.com';
const inline = 'font-medium text-foreground underline underline-offset-4 hover:text-primary';

function Way({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-display text-[1.75rem] font-normal leading-tight text-foreground">{title}</dt>
      <dd className="mt-3 space-y-2 text-base leading-relaxed text-muted-foreground">{children}</dd>
    </div>
  );
}

/**
 * Every way to reach the team on one page (founder request, Dec 10, 2026): the office number for calls
 * and texts, email, the contact form (the footer's ContactClose, which carries the optional text box),
 * partnerships and the company. The number comes from src/lib/legal.ts, so it matches every other page.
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
                Questions about a donation, a fundraiser or your account? Call, text or write to the CouponDonation team. We help people in the United States.
              </p>
            </Reveal>

            <Reveal delay={0.14} className="mt-12 md:mt-16">
              <p className="text-base text-muted-foreground">Call or text</p>
              <a href={`tel:${LEGAL_PHONE_TEL}`}
                className="mt-1 inline-block whitespace-nowrap font-display text-[clamp(2.6rem,10vw,6.5rem)] leading-[1.05] text-foreground transition-colors hover:text-primary">
                {LEGAL_PHONE}
              </a>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild size="lg" className="h-12 px-6 text-[0.95rem] font-semibold">
                  <a href={`tel:${LEGAL_PHONE_TEL}`}><Phone aria-hidden="true" />Call us</a>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 px-6 text-[0.95rem] font-semibold">
                  <a href={`sms:${LEGAL_PHONE_TEL}`}><MessageSquareText aria-hidden="true" />Send a text</a>
                </Button>
              </div>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground">
                Message and data rates may apply when you text us. To get texts from us, check the text message box on the form below; reply STOP to opt out at any time or HELP for help. See our <Link to="/terms#sms" className={inline}>SMS terms</Link>.
              </p>
            </Reveal>
          </div>
        </section>

        <section aria-label="Other ways to reach us" className="bg-[hsl(var(--primary-97))] py-14 md:py-20">
          <div className="container mx-auto max-w-5xl px-4">
            <dl className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              <Way title="Email">
                <p><a href={`mailto:${LEGAL_EMAIL}`} className={`${inline} break-words`}>support@<wbr />coupondonation.com</a></p>
                <p>A person on our team replies, usually within one working day.</p>
              </Way>
              <Way title="Send a message">
                <p><a href="#contact" className={inline}>Use the form below</a></p>
                <p>It goes straight to our support team, and you get a confirmation by email.</p>
              </Way>
              <Way title="Partnerships">
                <p><a href={`mailto:${PARTNER_EMAIL}`} className={`${inline} break-words`}>connect@<wbr />coupondonation.com</a></p>
                <p>For churches, nonprofits and community groups. <Link to="/partners" className={inline}>Partner with us</Link></p>
              </Way>
              <Way title="Company">
                <p>{COMPANY}, {COMPANY_FORM}.</p>
                <p>We serve people in the United States.</p>
              </Way>
            </dl>
            <p className="mt-12 max-w-3xl text-base leading-relaxed text-muted-foreground">
              Looking for a quick answer? <Link to="/faq" className={inline}>Read the FAQ</Link>. Please never send card numbers, coupon codes or PINs by phone, text, email or the form.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
