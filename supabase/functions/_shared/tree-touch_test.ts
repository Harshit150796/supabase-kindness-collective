// The homepage tree on phones and tablets (founder request, Dec 11, 2026): a finger turns the tree only
// left and right; an up or down swipe over the tree scrolls the page.
import { assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const root = new URL('../../../', import.meta.url);
const scene = Deno.readTextFileSync(new URL('src/components/landing/Tree3DScene.tsx', root));

Deno.test('vertical swipes over the tree scroll the page', () => {
  // OrbitControls sets touch-action:none on its element; TouchTurnsOnly gives vertical panning back.
  assert(scene.includes("el.style.touchAction = 'pan-y';"));
  assert(scene.includes('const el = connected || gl.domElement;'), 'the element OrbitControls listens on');
  assert(scene.includes("touchAction: 'pan-y',"), 'the wrapper keeps pan-y');
  // It renders after OrbitControls, so its effect runs after OrbitControls connects.
  const controls = scene.indexOf('<OrbitControls');
  const touch = scene.indexOf('<TouchTurnsOnly controlsRef={controlsRef} />');
  assert(controls > 0 && touch > controls && touch < scene.indexOf('<CameraRig controlsRef'));
});

Deno.test('a finger never tilts the tree; the mouse keeps its full range', () => {
  assert(scene.includes("el.addEventListener('pointerdown', onDown, { capture: true });"));
  assert(scene.includes("if (e.pointerType === 'mouse') { c.minPolarAngle = range.min; c.maxPolarAngle = range.max; return; }"));
  assert(scene.includes('c.minPolarAngle = polar;') && scene.includes('c.maxPolarAngle = polar;'));
  assert(scene.includes('enablePan={false}') && scene.includes('enableZoom={false}'));
});
