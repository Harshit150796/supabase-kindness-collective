// The whole homepage in one go after the opening (founder request, Dec 11, 2026): below-the-fold sections
// mount in the background, one at a time in page order, without holding up the tree.
import { assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const root = new URL('../../../', import.meta.url);
const read = (path: string) => Deno.readTextFileSync(new URL(path, root));

Deno.test('lazy sections queue for the background after the opening', () => {
  const lazy = read('src/components/LazyOnView.tsx');
  assert(lazy.includes("from '@/lib/backgroundMount'"));
  assert(lazy.includes('return queueBackgroundMount(el, () => startTransition(() => setShow(true)));'), 'time-sliced, so the tree keeps its frames');
  assert(lazy.includes('mountedInBackground(el);'), 'the next section waits for this one to commit');
  assert(lazy.includes('return backgroundLoading() ? loadPhotosSoon(el) : undefined;'));
  // Scrolling there first still mounts at once.
  assert(lazy.includes('new IntersectionObserver('));
});

Deno.test('the queue waits for the opening, goes in page order, and respects data saving', () => {
  const bg = read('src/lib/backgroundMount.ts');
  assert(bg.includes("window.addEventListener('cd:intro-end'"));
  assert(bg.includes('DOCUMENT_POSITION_PRECEDING'), 'page order');
  assert(bg.includes('if (state !== \'running\' || current) return;'), 'one section at a time');
  assert(bg.includes('stallTimer = window.setTimeout(() => finished(section), 8000);'), 'a failed section never blocks the rest');
  assert(bg.includes('connection?.saveData') && bg.includes('2g'), 'Save-Data and 2G keep loading on approach');
  assert(bg.includes("img.checkVisibility({ visibilityProperty: true })"), 'only photos that will show');
});
