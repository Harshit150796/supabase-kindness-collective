// The homepage hero's one button (founder request, Dec 11, 2026): CouponDonation grows like GoFundMe, so the
// hero gets people to start their own fundraiser. One logo-green "Start a fundraiser" button opens the
// request form; it replaced the split "Donate now | Ask for help" capsule. It is easy to find and tap and
// still rests above the tree.
import { assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const root = new URL('../../../', import.meta.url);
const read = (path: string) => Deno.readTextFileSync(new URL(path, root));

Deno.test('the hero has one Start a fundraiser button that opens the request form', () => {
  // Code only: the comments still tell the history of the old capsule.
  const hero = read('src/components/landing/hero/HeroHeadline.tsx').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert(hero.includes('<Link to="/apply" className="hero-start"'));
  assert(/>\s*Start a fundraiser\s*<\/Link>/.test(hero));
  assert(hero.split('<Link ').length === 2, 'exactly one link in the hero');
  for (const gone of ['hero-half', 'Donate now', 'Ask for help', 'Apply as Recipient', 'to="/donate"']) {
    assert(!hero.includes(gone), gone);
  }
});

Deno.test('the button is logo green, 44px on phones and 48px wider, and never rises into the header', () => {
  const css = read('src/index.css');
  assert(css.includes('.hero-start{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:44px;padding:0 22px 0 19px;border-radius:9999px;background:hsl(123 46% 34%);color:#fff;font-size:15px;'));
  assert(css.includes('@media (min-width:768px){.hero-start{gap:9px;height:48px;padding:0 27px 0 23px;font-size:16px}}'));
  assert(!/\.hero-(half|seam|sticker)/.test(css), 'the split capsule and sticker styles are gone');
  assert(css.includes('bottom:min(calc(100% - var(--canopy, 25.4%) + 20px),calc(100% - 10px - var(--hero-cta-h)))'));
  assert(css.includes('bottom:min(calc(100% - var(--canopy, 25.4%) + 36px),calc(100% - 10px - var(--hero-cta-h)))'));
});
