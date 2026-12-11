// The office number and the /contact page (founder request, Dec 10, 2026): +1 (888) 268-3674 for calls and
// texts, shown on every page; the old +1 (315) 898-6745 is gone everywhere. Since Dec 11, 2026 /contact also
// shows the company's second line, +1 (315) 549-0997, and both email addresses.
import { assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { SMS_NUMBER, SMS_NUMBER_TEL } from './sms-consent.ts';

const root = new URL('../../../', import.meta.url);
const read = (path: string) => Deno.readTextFileSync(new URL(path, root));

function* walk(dir: string): Generator<string> {
  for (const entry of Deno.readDirSync(new URL(dir, root))) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory) { if (entry.name !== 'node_modules' && entry.name !== 'migrations') yield* walk(path); }
    else if (/\.(tsx?|txt|xml|html|json|md)$/.test(entry.name) && !entry.name.endsWith('_test.ts')) yield path;
  }
}

Deno.test('the old phone number is gone everywhere', () => {
  const old = /898[-. ]?6745|8986745/;
  for (const file of [...walk('src'), ...walk('public'), ...walk('supabase/functions'), 'index.html']) {
    assert(!old.test(read(file)), file);
  }
});

Deno.test('every page shows the office number, and its links dial the same number', () => {
  assert(SMS_NUMBER === '+1 (888) 268-3674' && SMS_NUMBER_TEL === '+18882683674');
  const legal = read('src/lib/legal.ts');
  assert(legal.includes('export const LEGAL_PHONE = SMS_NUMBER;') && legal.includes('export const LEGAL_PHONE_TEL = SMS_NUMBER_TEL;'));
  const footer = read('src/components/layout/Footer.tsx');
  assert(footer.includes('href={`tel:${LEGAL_PHONE_TEL}`}') && footer.includes('{LEGAL_PHONE}</a>'), 'footer');
  assert(footer.includes('<Link to="/contact"'), 'footer links the contact page');
  const form = read('src/components/layout/ContactClose.tsx');
  assert(form.includes('xl:hidden') && (form.match(/tel:\$\{LEGAL_PHONE_TEL\}/g) ?? []).length === 2, 'contact form on every screen size');
  assert(read('src/components/legal/LegalPage.tsx').includes('href={`tel:${LEGAL_PHONE_TEL}`}'), 'legal pages');
  const menu = read('src/components/navigation/SiteMenu.tsx');
  assert(menu.includes('href={`tel:${SUPPORT_PHONE_TEL}`}'), 'menu');
  const html = read('index.html');
  assert((html.match(/"telephone": "\+1-888-268-3674"/g) ?? []).length === 2, 'search engine data');
  assert(read('supabase/functions/coupon-chat/index.ts').includes('+1 (888) 268-3674'), 'assistant');
  // No hand-typed tel: links that could drift from the number shown.
  for (const file of walk('src')) {
    for (const match of read(file).matchAll(/tel:\+?\d{10,11}/g)) assert(false, `${file}: ${match[0]}`);
  }
});

Deno.test('the contact page has every way to reach us and is linked from the site', () => {
  const page = read('src/pages/Contact.tsx');
  const legal = read('src/lib/legal.ts');
  assert(legal.includes("export const OFFICE_PHONE = '+1 (315) 549-0997';") && legal.includes("export const OFFICE_PHONE_TEL = '+13155490997';"));
  for (const part of [
    'href={`tel:${LEGAL_PHONE_TEL}`}', 'href={`sms:${LEGAL_PHONE_TEL}`}', '{LEGAL_PHONE}', 'mailto:${LEGAL_EMAIL}',
    'href={`tel:${OFFICE_PHONE_TEL}`}', '{OFFICE_PHONE}', 'mailto:${PARTNER_EMAIL}', 'support@<wbr />coupondonation.com', 'connect@<wbr />coupondonation.com',
    "PARTNER_EMAIL = 'connect@coupondonation.com'", '<a href="#contact"', '<Footer />', 'path="/contact"',
    'reply STOP to opt out at any time or HELP for help', '<Link to="/terms#sms"',
  ]) assert(page.includes(part), part);
  assert(!page.includes('<Footer contact={false}'), 'the contact form (with the text box) is on the page');
  assert(read('src/App.tsx').includes('<Route path="/contact" element={<Contact />} />'));
  assert(read('src/components/navigation/siteLinks.ts').includes("{ label: 'Contact', to: '/contact' }"));
  assert(read('public/sitemap.xml').includes('<loc>https://coupondonation.com/contact</loc>'));
  assert(read('public/llms.txt').includes('(https://coupondonation.com/contact)'));
});
