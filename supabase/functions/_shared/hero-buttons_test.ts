// The homepage's two hero buttons (founder request, Dec 11, 2026): "Ask for help" instead of "Apply as
// Recipient", and bigger buttons that are easier to find and tap, still resting above the tree.
import { assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const root = new URL('../../../', import.meta.url);
const read = (path: string) => Deno.readTextFileSync(new URL(path, root));

Deno.test('the blue half says Ask for help and still opens the request form', () => {
  const hero = read('src/components/landing/hero/HeroHeadline.tsx');
  assert(hero.includes('<Link to="/apply" className="hero-half hero-half-ask"') && hero.includes('>Ask for help</Link>'));
  assert(!hero.includes('>Apply as Recipient<'));
  assert(hero.includes('>Donate now'));
});

Deno.test('buttons are 44px on phones and 48px wider, and the block never rises into the header', () => {
  const css = read('src/index.css');
  assert(css.includes('.hero-half{display:inline-flex;align-items:center;justify-content:center;height:44px;font-size:15px;'));
  assert(css.includes('@media (min-width:768px){.hero-half{height:48px;font-size:16px}'));
  assert(css.includes('bottom:min(calc(100% - var(--canopy, 25.4%) + 20px),calc(100% - 10px - var(--hero-cta-h)))'));
  assert(css.includes('bottom:min(calc(100% - var(--canopy, 25.4%) + 36px),calc(100% - 10px - var(--hero-cta-h)))'));
});
