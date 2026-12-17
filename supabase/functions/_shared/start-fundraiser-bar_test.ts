// "Start a fundraiser" close at hand on every device (founder request, Dec 17, 2026; design 7 of 10).
import { assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const root = new URL('../../../', import.meta.url);
const read = (path: string) => Deno.readTextFileSync(new URL(path, root));

Deno.test('phones get a green Start a fundraiser bar pinned to the bottom of the homepage', () => {
  const bar = read('src/components/landing/StartFundraiserBar.tsx');
  assert(bar.includes('fixed inset-x-0 bottom-0') && bar.includes('md:hidden'), 'pinned, phones only');
  assert(/<Button asChild className="h-12 w-full[^"]*">\s*<Link to="\/apply"[^>]*>Start a fundraiser<\/Link>/.test(bar), 'solid green full-width button');
  assert(bar.includes("document.querySelector('.hero-start')"), 'waits until the hero button has scrolled away');
  assert(bar.includes('aria-label="Privacy information"'), 'steps aside for the cookie bar');
  assert(bar.includes("classList.contains('cd-intro')"), 'stays out of the opening');
  assert(bar.includes('IntersectionObserver') && !bar.includes("addEventListener('scroll'"), 'no layout reads on scroll');
  assert(bar.includes('motion-reduce:transition-none'));
  const home = read('src/pages/Index.tsx');
  assert(/<StartFundraiserBar>\s*<LazyOnView[^>]*>\s*<>\s*<Footer \/>/.test(home), 'wraps the footer, so it steps aside there');
  assert(read('src/components/landing/hero/HeroHeadline.tsx').includes('className="hero-start"'));
});

Deno.test('the list ends with a green Start a fundraiser on laptops and a solid green tile in the phone mosaic', () => {
  const section = read('src/components/landing/ImpactStories.tsx');
  assert(/<div className="mt-10 hidden items-center gap-6 md:flex">\s*<Button asChild className="h-12 px-8[^"]*"><Link to="\/apply"[^>]*>Start a fundraiser<\/Link><\/Button>\s*<Link to="\/stories"/.test(section));
  const mosaic = read('src/components/landing/FundraiserMosaic.tsx');
  assert(/<Link to="\/apply"[^>]*className="[^"]*bg-primary[^"]*text-primary-foreground/.test(mosaic), 'end tile is solid green');
});
