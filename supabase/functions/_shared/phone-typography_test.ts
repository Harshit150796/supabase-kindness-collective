// Phone typography (founder request, Dec 10, 2026): titles sized for phones, the first content near the
// header, readable footer and cookie text, and touch-sized controls. Desktop sizes stay on sm:/md:.
import { assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const root = new URL('../../../', import.meta.url);
const read = (path: string) => Deno.readTextFileSync(new URL(path, root));

Deno.test('page titles are 44px on phones and keep their desktop size', () => {
  for (const file of ['src/pages/Stories.tsx', 'src/pages/HowItWorks.tsx', 'src/pages/FAQ.tsx', 'src/pages/Blog.tsx', 'src/pages/NotFound.tsx',
    'src/components/story/EditorialStoryLayout.tsx', 'src/components/landing/CTASection.tsx']) {
    assert(/text-\[2\.75rem\][^"]*sm:text-6xl[^"]*md:text-8xl/.test(read(file)), file);
  }
  for (const file of ['src/components/legal/LegalPage.tsx', 'src/components/seo/HelpSections.tsx', 'src/pages/Contact.tsx', 'src/pages/Search.tsx', 'src/pages/Partners.tsx']) {
    assert(/text-\[2\.75rem\][^"]*sm:text-5xl/.test(read(file)), file);
  }
  // No page title or section heading starts at 48px or more on phones.
  for (const file of ['src/pages/Stories.tsx', 'src/pages/HowItWorks.tsx', 'src/pages/FAQ.tsx', 'src/components/legal/LegalPage.tsx', 'src/components/seo/HelpSections.tsx',
    'src/components/landing/ImpactStories.tsx', 'src/components/landing/WhatWeDo.tsx', 'src/components/landing/TestimonialsSection.tsx']) {
    for (const match of read(file).matchAll(/<h[12][^>]*className="([^"]*)"/g)) {
      assert(!/(^|\s)text-(5xl|6xl|7xl|8xl)(\s|$)/.test(match[1]), `${file}: ${match[1]}`);
    }
  }
});

Deno.test('the first content sits near the header on phones', () => {
  const fundraiser = read('src/pages/PublicFundraiser.tsx');
  assert(fundraiser.includes('<main className="container mx-auto px-4 pt-3 md:pt-28">'));
  assert(fundraiser.includes('text-[2rem] font-normal leading-[1.08] text-ink sm:mt-4 sm:text-4xl'));
  assert(read('src/components/legal/LegalPage.tsx').includes('pt-10 md:pt-32'));
  assert(read('src/components/seo/HelpSections.tsx').includes('<section className="pb-12 pt-10 md:pb-20 md:pt-36">'));
  for (const file of ['src/pages/Stories.tsx', 'src/pages/FAQ.tsx', 'src/pages/HowItWorks.tsx', 'src/pages/Blog.tsx']) {
    assert(read(file).includes('<section className="pb-16 pt-10 md:py-36">'), file);
  }
});

Deno.test('small print stays readable and controls are touch-sized on phones', () => {
  const footer = read('src/components/layout/Footer.tsx');
  assert(footer.includes('text-[14px] leading-5 text-primary-foreground/85 md:text-[13px]'));
  assert(footer.includes('text-[13px] leading-5 text-primary-foreground/75 md:text-[12px]'));
  // The cookie bar keeps its founder-approved look (unchanged).
  const css = read('src/index.css');
  assert(css.includes('@media (max-width:639px){.contact-hint{font-size:.875rem}}'));
  assert(css.includes('width:40px;height:44px'), 'drive bar close button');
  // Inputs stay 16px on phones so iOS never zooms the page.
  // (Large display-type boxes, data-large-type, are bigger than 16px and keep their size: the apply title.)
  assert(css.includes('textarea:not([data-large-type]), select { font-size: 16px !important; }'));
});
