/**
 * The whole page in one go after the opening (founder request, Dec 11, 2026): every lazy section
 * (LazyOnView) mounts in the background, in page order, one per idle period, so its code, data and
 * photos are ready before anyone scrolls to it. Rendering runs in a React transition (time-sliced, so
 * the tree keeps its frames), each section waits for the one before it to commit, and photos inside
 * mounted sections are switched from lazy to eager in small batches. Scrolling to a section first still
 * mounts it at once. Skipped when the visitor asked to save data (Save-Data or a 2G connection): sections
 * then mount on view, as before.
 */

type Section = { el: HTMLElement; mount: () => void };

const waiting = new Set<Section>();
let state: 'new' | 'waiting' | 'running' | 'off' = 'new';
let current: Section | null = null;
let stallTimer = 0;

function savesData(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? '');
}

function idle(fn: () => void, timeout = 1500) {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(fn, { timeout });
  else window.setTimeout(fn, 120);
}

/** The first waiting section in page order. */
function firstInPage(): Section | null {
  let first: Section | null = null;
  for (const section of waiting) {
    if (!section.el.isConnected) { waiting.delete(section); continue; }
    if (!first || first.el.compareDocumentPosition(section.el) & Node.DOCUMENT_POSITION_PRECEDING) first = section;
  }
  return first;
}

function next() {
  if (state !== 'running' || current) return;
  const section = firstInPage();
  if (!section) return;
  waiting.delete(section);
  current = section;
  // A section whose code fails to load must not hold up the rest.
  window.clearTimeout(stallTimer);
  stallTimer = window.setTimeout(() => finished(section), 8000);
  section.mount();
}

function finished(section: Section) {
  if (current !== section) return;
  window.clearTimeout(stallTimer);
  current = null;
  // Short: the rendering itself is time-sliced, so this only paces the sections.
  idle(next, 600);
}

function start() {
  if (state !== 'waiting') return;
  state = 'running';
  idle(next);
}

/** Sections call this once; returns `unregister`. `mount` must end with `mountedInBackground(el)` on commit. */
export function queueBackgroundMount(el: HTMLElement, mount: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  if (state === 'new') {
    if (savesData()) state = 'off';
    else {
      state = 'waiting';
      // The opening owns the network and main thread until it ends; elsewhere wait for the page to settle.
      // After the opening, a short pause first, so the hero's own entrance plays on a quiet page.
      if (document.documentElement.classList.contains('cd-intro')) window.addEventListener('cd:intro-end', () => window.setTimeout(() => idle(start), 800), { once: true });
      else if (document.readyState === 'complete') idle(start);
      else window.addEventListener('load', () => idle(start), { once: true });
    }
  }
  if (state === 'off') return () => undefined;
  const section: Section = { el, mount };
  waiting.add(section);
  if (state === 'running') idle(next);
  return () => {
    waiting.delete(section);
    // Left the page before committing: don't wait for it. (Still on the page means it is mounting now.)
    if (current === section && !section.el.isConnected) finished(section);
  };
}

/** A section committed (however it was mounted): carry on with the next one. */
export function mountedInBackground(el: HTMLElement) {
  if (current?.el === el) finished(current);
}

/** Whether lazy photos should be fetched now rather than on approach. */
export const backgroundLoading = () => state === 'running';

/**
 * Only photos that will actually show: not inside something hidden (the cards laptops leave out, the
 * other version of a section). Browsers without checkVisibility keep loading photos on approach.
 */
const shown = (img: HTMLImageElement) =>
  typeof img.checkVisibility === 'function' && img.checkVisibility({ visibilityProperty: true });

/**
 * Photos inside a mounted section start loading now, a few per idle period, instead of when they near
 * the screen; photos the section adds later (after its data arrives) follow for the next 30 seconds.
 */
export function loadPhotosSoon(root: HTMLElement): () => void {
  if (state !== 'running') return () => undefined;
  const queue: HTMLImageElement[] = [];
  let scheduled = false;
  const pump = () => {
    scheduled = false;
    for (const img of queue.splice(0, 6)) if (img.isConnected && img.loading === 'lazy' && shown(img)) img.loading = 'eager';
    if (queue.length) { scheduled = true; idle(pump, 1000); }
  };
  const take = (nodes: Iterable<Element>) => {
    for (const img of nodes) if (img instanceof HTMLImageElement && img.loading === 'lazy') queue.push(img);
    if (queue.length && !scheduled) { scheduled = true; idle(pump, 1000); }
  };
  take(root.querySelectorAll('img[loading="lazy"]'));
  if (typeof MutationObserver === 'undefined') return () => undefined;
  const observer = new MutationObserver((records) => {
    for (const record of records) for (const node of record.addedNodes) {
      if (!(node instanceof Element)) continue;
      take(node.matches('img[loading="lazy"]') ? [node] : node.querySelectorAll('img[loading="lazy"]'));
    }
  });
  observer.observe(root, { childList: true, subtree: true });
  const stop = window.setTimeout(() => observer.disconnect(), 30000);
  return () => { observer.disconnect(); window.clearTimeout(stop); };
}
