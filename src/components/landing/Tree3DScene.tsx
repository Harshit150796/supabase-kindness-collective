import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, addEffect, useFrame, useThree } from '@react-three/fiber';
import { useIsMobile } from '@/hooks/use-mobile';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
// Postprocessing intentionally not imported — bloom/vignette disabled, keeps mobile bundle smaller.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Tree, getBranchTips } from './tree3d/Tree';
import { CouponFruit, type CouponState } from './tree3d/CouponFruit';
import { Ground } from './tree3d/Ground';
import { Sky } from './tree3d/Sky';
import { COUPON_FRUITS, preloadCouponLogos } from './tree3d/couponDesign';
import { useFallingDonations } from '@/hooks/useFallingDonations';
import { InteractionProvider, useInteraction, type TimeOfDay } from './tree3d/InteractionContext';
import { HitZones } from './tree3d/HitZones';
import { Fireflies } from './tree3d/Fireflies';
import { TrunkRipple } from './tree3d/TrunkRipple';
import { Bird } from './tree3d/Bird';
import { AmbientBirds } from './tree3d/AmbientBirds';
import { RecipientStoryPanel } from './tree3d/RecipientStoryPanel';
import { TransparencyPopover } from './tree3d/TransparencyPopover';
import { PlantsLayer } from './tree3d/PlantsLayer';
import { HillLife } from './tree3d/HillLife';

/** Decided once per visit (Oct 1 to Nov 15, by the visitor's date). */
import { PlantSprout } from './tree3d/PlantSprout';
import { SparkleBurst } from './tree3d/SparkleBurst';
import { prewarmTreeTextures } from './tree3d/textures';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { SLOW_TREE_FPS, shouldReduceQuality } from '@/lib/treeQuality';
import { createRefreshTracker, pacingDivisor } from '@/lib/framePacing';
import { facing, pickDropSlot } from './tree3d/dropChoice';
import { useDeviceTier, type DeviceTier, type TierSettings } from '@/hooks/useDeviceTier';

/** The tree lets one coupon fall every 5s (see the auto-drop timer below). */
const AUTO_DROP_MS = 5000;

// Start all opening SVG decodes alongside the model/Draco preload at module evaluation.
const OPENING_LOGOS = [
  'walmart', 'cvs', 'target', 'dominos', 'aldi',
  'starbucks', 'mcdonalds', 'instacart', 'amazon', 'home-depot', 'uber', 'publix',
  'doordash', 'walgreens', 'taco-bell', 'whole-foods', 'costco', 'lyft',
];
const OPENING_FRUITS = OPENING_LOGOS.flatMap(logo => {
  const fruit = COUPON_FRUITS.find(fruit => fruit.logo === logo);
  return fruit ? [fruit] : [];
});
const openingLogoPreload = preloadCouponLogos(OPENING_FRUITS, { paintAhead: true });
// The ground and leaf textures are drawn while the model downloads, not when it lands.
prewarmTreeTextures();

const GROUND_Y = -0.01;
const DEFAULT_CAM = new THREE.Vector3(0, 4.0, 13);
const TARGET = new THREE.Vector3(0, 3.4, 0);
const MOBILE_CAM = new THREE.Vector3(0, 4.4, 16);
const MOBILE_TARGET = new THREE.Vector3(0, 3.6, 0);
const MOBILE_BASE_DIST = 16;

// Frame-loop scratch objects — avoids per-frame allocation inside useFrame.
const TMP_OFFSET = new THREE.Vector3();
const TMP_SPHERICAL = new THREE.Spherical();

/**
 * Procedural image-based lighting. RoomEnvironment is bundled with Three.js,
 * so this restores material sheen without downloading an HDR asset.
 */
function ProceduralEnvironment() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);

  useEffect(() => {
    const previousEnvironment = scene.environment;
    const room = new RoomEnvironment();
    // fromScene never uses the equirectangular shader, so it is not compiled here.
    const generator = new THREE.PMREMGenerator(gl);
    const target = generator.fromScene(room, 0.04);
    scene.environment = target.texture;

    return () => {
      if (scene.environment === target.texture) scene.environment = previousEnvironment;
      target.dispose();
      generator.dispose();
      room.dispose();
    };
  }, [gl, scene]);

  return null;
}

const TEXTURE_SLOTS = ['map', 'normalMap', 'alphaMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'bumpMap'] as const;
const nextTask = () => new Promise<void>((resolve) => { window.setTimeout(resolve, 0); });

/** Every texture the materials under `root` will sample. */
function texturesUnder(root: THREE.Object3D) {
  const found = new Set<THREE.Texture>();
  root.traverse((object) => {
    const material = (object as THREE.Mesh).material;
    for (const m of Array.isArray(material) ? material : material ? [material] : []) {
      for (const slot of TEXTURE_SLOTS) {
        const texture = (m as unknown as Record<string, unknown>)[slot];
        if (texture instanceof THREE.Texture) found.add(texture);
      }
    }
  });
  return found;
}

/**
 * Sends textures to the GPU ahead of the frame that first shows them (which would otherwise stall on
 * every one in turn), in slices of about 8ms so the page keeps its frames on slower machines too.
 */
async function uploadAhead(gl: THREE.WebGLRenderer, textures: Iterable<THREE.Texture>, isDone: () => boolean) {
  let slice = performance.now();
  for (const texture of textures) {
    if (isDone()) return;
    try { gl.initTexture(texture); } catch { /* the first frame uploads whatever is left */ }
    if (performance.now() - slice > 8) { await nextTask(); slice = performance.now(); }
  }
}

/**
 * Compiles (in parallel where the GPU allows) and uploads everything under `root` while it is
 * still hidden, so the frame that first shows it reuses finished programs and resident textures.
 */
async function prepareHidden(gl: THREE.WebGLRenderer, root: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene) {
  let settled = false;
  const compiled = gl.compileAsync(root, camera, scene).catch(() => undefined);
  const deadline = new Promise((resolve) => window.setTimeout(resolve, 3000));
  await Promise.all([Promise.race([compiled, deadline]), uploadAhead(gl, texturesUnder(root), () => settled)]);
  settled = true;
}

/**
 * Compiles every scene shader before the first frame. With KHR_parallel_shader_compile
 * the GPU compiles them in parallel while the page keeps animating, instead of the
 * first frame freezing the main thread on each one in turn; without the extension the
 * work is only queued early. The first frame then reuses the finished programs.
 */
function ShaderWarmup({ onDone }: { onDone: () => void }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    let done = false;
    let timer = 0;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      gl.domElement.dataset.treeCompiledMs = performance.now().toFixed(1);
      onDone();
    };
    let pending: THREE.Material[] = [];
    try {
      // Runs after the scene's own effects, so lights, fog, shadows and the
      // environment map match the first frame and its programs are reused.
      pending = [...gl.compile(scene, camera)];
    } catch {
      finish();
      return;
    }
    // While the GPU compiles, the model's and the ground's textures go up one per task,
    // so the first frame doesn't upload them all at once.
    let uploaded = false;
    void uploadAhead(gl, texturesUnder(scene), () => done).then(() => { uploaded = true; });
    // A lost context never reports completion; past the deadline the first frame
    // simply compiles whatever is left, as it would have without this step.
    const deadline = performance.now() + 5000;
    const poll = () => {
      if (done) return;
      pending = pending.filter((material) => {
        const program = gl.properties.get(material)?.currentProgram;
        return !!program && typeof program.isReady === 'function' && !program.isReady();
      });
      if ((!pending.length && uploaded) || performance.now() > deadline) finish();
      else timer = window.setTimeout(poll, 16);
    };
    poll();
    return () => {
      done = true;
      window.clearTimeout(timer);
    };
  }, [gl, scene, camera, onDone]);

  return null;
}

/**
 * Phones and tablets (founder request, Dec 11, 2026): a finger turns the tree only left and right, and
 * an up or down swipe over the tree scrolls the page. OrbitControls sets touch-action:none on the
 * element it listens on (R3F's canvas wrapper), which stopped the page scrolling over the tree; pan-y
 * gives vertical swipes back to the browser, which scrolls and cancels the drag (pointercancel ends it).
 * While a finger is down the tilt is held where it is, so a sideways swipe never tips the tree. Mouse
 * dragging on laptops keeps its full range.
 */
function TouchTurnsOnly({ controlsRef }: { controlsRef: React.RefObject<OrbitControlsImpl> }) {
  const connected = useThree((state) => state.events.connected as HTMLElement | undefined);
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    // Same element OrbitControls connects to; its own effect runs first (it renders before this).
    const el = connected || gl.domElement;
    el.style.touchAction = 'pan-y';
    let range: { min: number; max: number } | null = null;
    let held: OrbitControlsImpl | null = null;
    const onDown = (e: PointerEvent) => {
      const c = controlsRef.current;
      if (!c) return;
      held = c;
      if (!range) range = { min: c.minPolarAngle, max: c.maxPolarAngle };
      if (e.pointerType === 'mouse') { c.minPolarAngle = range.min; c.maxPolarAngle = range.max; return; }
      const polar = c.getPolarAngle();
      c.minPolarAngle = polar;
      c.maxPolarAngle = polar;
    };
    // Capture runs before OrbitControls' own pointerdown on the same element.
    el.addEventListener('pointerdown', onDown, { capture: true });
    return () => {
      el.removeEventListener('pointerdown', onDown, { capture: true });
      if (held && range) { held.minPolarAngle = range.min; held.maxPolarAngle = range.max; }
    };
  }, [connected, gl, controlsRef]);
  return null;
}


function CameraRig({
  controlsRef,
  zoomProgressRef,
  isMobile,
}: {
  controlsRef: React.RefObject<OrbitControlsImpl>;
  zoomProgressRef: React.MutableRefObject<number>;
  isMobile: boolean;
}) {
  const { camera, mouse, size, gl, controls } = useThree();
  const gentle = useMotionPreference() === 'gentle';
  const { parallaxBoostRef } = useInteraction();
  const lastInteractionRef = useRef(performance.now() / 1000);
  const resetAnim = useRef<{ start: number; from: THREE.Vector3 } | null>(null);
  // Fit the full rotating canopy envelope, not just the trunk, on narrow canvases.
  const aspect = size.width / Math.max(size.height, 1);
  const verticalFov = THREE.MathUtils.degToRad(isMobile ? 32 : 38);
  const fitDist = Math.max(isMobile ? MOBILE_BASE_DIST : 13,
    4.5 / (Math.tan(verticalFov / 2) * Math.min(aspect, 1)));
  const defaultCam = (isMobile ? MOBILE_CAM : DEFAULT_CAM).clone();
  defaultCam.z = fitDist;
  const target = isMobile ? MOBILE_TARGET : TARGET;
  const baseDist = fitDist;
  // Seed at the current zoom progress so the initial (already pulled-back) view
  // paints immediately instead of animating outward on load.
  const currentDistRef = useRef(baseDist + zoomProgressRef.current * 4);

  useEffect(() => {
    currentDistRef.current = baseDist + zoomProgressRef.current * 4;
    if (gentle) {
      camera.position.copy(defaultCam); camera.position.z = currentDistRef.current;
      camera.lookAt(target); controlsRef.current?.target.copy(target);
    }
  }, [baseDist, zoomProgressRef, gentle, camera, controlsRef]);

  // Drei creates the controls after its first render. Wait for the actual ref,
  // rather than treating the still-null first effect as a completed attachment.
  useEffect(() => {
    let frame = 0;
    let detach: (() => void) | undefined;
    const attach = () => {
      const c = controlsRef.current;
      if (!c) { frame = requestAnimationFrame(attach); return; }
      const onStart = () => {
        lastInteractionRef.current = performance.now() / 1000;
        resetAnim.current = null;
      };
      const onChange = () => {
        lastInteractionRef.current = performance.now() / 1000;
        gl.domElement.dataset.treeAzimuth = c.getAzimuthalAngle().toFixed(4);
      };
      gl.domElement.dataset.treeAzimuth = c.getAzimuthalAngle().toFixed(4);
      c.addEventListener('start', onStart);
      c.addEventListener('change', onChange);
      detach = () => {
        c.removeEventListener('start', onStart);
        c.removeEventListener('change', onChange);
      };
    };
    attach();
    return () => { cancelAnimationFrame(frame); detach?.(); };
  }, [controlsRef, controls, gl]);

  // Expose reset on double-click via window event
  useEffect(() => {
    const onReset = () => {
      resetAnim.current = { start: performance.now() / 1000, from: camera.position.clone() };
    };
    window.addEventListener('tree3d-reset-camera', onReset);
    return () => window.removeEventListener('tree3d-reset-camera', onReset);
  }, [camera]);

  const cameraStampRef = useRef(0);
  useFrame((_, dt) => {
    // QA readout of the camera, a few times a second rather than a DOM write on every frame.
    const stamp = performance.now();
    if (stamp - cameraStampRef.current > 250) {
      cameraStampRef.current = stamp;
      gl.domElement.dataset.treeCamera = camera.position.toArray().map(v => v.toFixed(4)).join(',');
    }
    if (gentle) return;
    const c = controlsRef.current;
    if (!c) return;
    const now = performance.now() / 1000;
    const idle = now - lastInteractionRef.current;

    // Camera reset animation (double-click)
    if (resetAnim.current) {
      const k = Math.min(1, (now - resetAnim.current.start) / 0.6);
      const eased = 1 - Math.pow(1 - k, 3);
      camera.position.lerpVectors(resetAnim.current.from, defaultCam, eased);
      c.target.copy(target);
      if (k >= 1) resetAnim.current = null;
    }

    // Drive camera distance from external zoomProgress (scroll-controlled)
    const targetDist = baseDist + zoomProgressRef.current * 4;
    currentDistRef.current += (targetDist - currentDistRef.current) * Math.min(1, dt * 6);
    TMP_OFFSET.copy(camera.position).sub(c.target);
    TMP_SPHERICAL.setFromVector3(TMP_OFFSET);
    TMP_SPHERICAL.radius = currentDistRef.current;
    TMP_OFFSET.setFromSpherical(TMP_SPHERICAL);
    camera.position.copy(c.target).add(TMP_OFFSET);


    // Subtle parallax overlay when not actively dragging (idle > 0.2s)
    if (idle > 0.2 && !resetAnim.current) {
      const boost = parallaxBoostRef.current.value;
      const dx = mouse.x * 0.25 * boost;
      const dy = mouse.y * 0.12 * boost;
      // apply as offset on top of current orbit position
      camera.position.x += dx * dt * 0.6;
      camera.position.y += dy * dt * 0.6;
    }

    c.update();
  });

  return null;
}

export const FIRST_SHADOW_SIZE = 2048;
const STAGED_SHADOW_FRAMES = 60;
function DayNightLights({ shadowSize = 4096, shadowBlur = 25, tightShadow = false }: { shadowSize?: number; shadowBlur?: number; tightShadow?: boolean }) {
  const { timeOfDay } = useInteraction();
  const dirRef = useRef<THREE.DirectionalLight>(null);
  const ambRef = useRef<THREE.AmbientLight>(null);
  const fillRef = useRef<THREE.DirectionalLight>(null);
  const fogColorRef = useRef(new THREE.Color('#DCE6D5'));
  const { scene } = useThree();
  // The first frames use a 2048 shadow map so the tree appears sooner; full size follows ~1s later.
  const [warm, setWarm] = useState(false);
  const drawn = useRef(0);
  useFrame(() => { if (!warm && ++drawn.current >= STAGED_SHADOW_FRAMES) setWarm(true); });
  const liveShadow = warm ? shadowSize : Math.min(shadowSize, FIRST_SHADOW_SIZE);
  useEffect(() => {
    const light = dirRef.current;
    if (!light) return;
    light.shadow.map?.dispose(); light.shadow.map = null;
    light.shadow.mapSize.set(liveShadow, liveShadow);
    light.shadow.needsUpdate = true;
  }, [liveShadow]);

  const targets: Record<TimeOfDay, { dirCol: string; dirInt: number; ambCol: string; ambInt: number; fillCol: string; fillInt: number; fog: string }> = useMemo(
    () => ({
      day: { dirCol: '#FFF4E0', dirInt: 1.35, ambCol: '#F4F1E8', ambInt: 0.75, fillCol: '#BFD8E8', fillInt: 0.45, fog: '#DCE6D5' },
      night: { dirCol: '#9DB4E6', dirInt: 0.45, ambCol: '#5A6B8A', ambInt: 0.35, fillCol: '#3A4A7E', fillInt: 0.2, fog: '#1A2440' },
    }),
    []
  );

  // Pre-built target colours — identical values, just allocated once instead of
  // three `new THREE.Color()` per frame.
  const targetColors = useMemo(() => {
    const build = (k: TimeOfDay) => ({
      dir: new THREE.Color(targets[k].dirCol),
      amb: new THREE.Color(targets[k].ambCol),
      fill: new THREE.Color(targets[k].fillCol),
      fog: new THREE.Color(targets[k].fog),
    });
    return { day: build('day'), night: build('night') } as Record<
      TimeOfDay,
      { dir: THREE.Color; amb: THREE.Color; fill: THREE.Color; fog: THREE.Color }
    >;
  }, [targets]);

  // Lights start in this load's sky, so a night scene never opens in daylight.
  const initialTime = useRef<TimeOfDay>(timeOfDay).current;
  const initial = targets[initialTime];
  const dirColor = useMemo(() => new THREE.Color(initial.dirCol), [targets]);
  const ambColor = useMemo(() => new THREE.Color(initial.ambCol), [targets]);
  const fillColor = useMemo(() => new THREE.Color(initial.fillCol), [targets]);

  useEffect(() => { fogColorRef.current.set(initial.fog); }, [initial]);
  useFrame((_, dt) => {
    const t = targets[timeOfDay];
    const tc = targetColors[timeOfDay];
    const k = Math.min(dt * 1.5, 0.05);
    if (dirRef.current) {
      dirColor.lerp(tc.dir, k);
      dirRef.current.color.copy(dirColor);
      dirRef.current.intensity += (t.dirInt - dirRef.current.intensity) * k;
    }
    if (ambRef.current) {
      ambColor.lerp(tc.amb, k);
      ambRef.current.color.copy(ambColor);
      ambRef.current.intensity += (t.ambInt - ambRef.current.intensity) * k;
    }
    if (fillRef.current) {
      fillColor.lerp(tc.fill, k);
      fillRef.current.color.copy(fillColor);
      fillRef.current.intensity += (t.fillInt - fillRef.current.intensity) * k;
    }
    if (scene.fog) {
      fogColorRef.current.lerp(tc.fog, k);
      (scene.fog as THREE.Fog).color.copy(fogColorRef.current);
    }
  });


  return (
    <>
      <ambientLight ref={ambRef} intensity={initial.ambInt} color={initial.ambCol} />
      <directionalLight
        ref={dirRef}
        position={[6, 11, 5]}
        intensity={initial.dirInt}
        color={initial.dirCol}
        castShadow
        shadow-mapSize-width={liveShadow}
        shadow-mapSize-height={liveShadow}
        shadow-camera-left={tightShadow ? -5 : -12}
        shadow-camera-right={tightShadow ? 5 : 12}
        shadow-camera-top={tightShadow ? 9 : 12}
        shadow-camera-bottom={tightShadow ? -1.5 : -3}
        shadow-bias={-0.0005}
        shadow-radius={8}
        shadow-blurSamples={shadowBlur}
      />
      <directionalLight ref={fillRef} position={[-6, 5, -3]} intensity={initial.fillInt} color={initial.fillCol} />
    </>
  );
}

/**
 * Toggles shadow rendering in place so a runtime tier downgrade never remounts
 * the Canvas.
 */
function ShadowSwitch({ enabled }: { enabled: boolean }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    gl.shadowMap.enabled = enabled;
    gl.shadowMap.needsUpdate = true;
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => (m.needsUpdate = true));
    });
  }, [gl, scene, enabled]);
  return null;
}

/**
 * Draws the scene itself (render priority 1, so R3F stops drawing on its own): every frame until the
 * reveal, because the opening counts drawn frames, then about 60 times a second on 120Hz-and-up
 * screens (see framePacing.ts) so the tree leaves the GPU room for the cursor and scrolling.
 */
const pace = { draw: true, frame: 0, drawn: 0 };
function FramePacer() {
  useEffect(() => {
    const refresh = createRefreshTracker();
    return addEffect((timestamp) => {
      const divisor = pacingDivisor(refresh.push(timestamp));
      pace.frame++;
      pace.draw = !window.__cdTreeReady || divisor === 1 || pace.frame % divisor === 0;
    });
  }, []);
  useFrame(({ gl, scene, camera }) => {
    if (!pace.draw) return;
    gl.render(scene, camera);
    pace.drawn++;
  }, 1);
  return null;
}

/** Sample only committed, visible rendering; loading/hidden time is not hardware evidence. */
/** Page-load jank must not count: wait 2s, then step down only after two slow samples in a row. */
function PerfWatchdog({ onSlow, active }: { onSlow: () => void; active: boolean }) {
  const sample = useRef({ start: 0, drawn: 0, warm: 0, strikes: 0 });
  const slowBelow = useMemo(() => (matchMedia('(hover: hover) and (pointer: fine)').matches ? SLOW_TREE_FPS.pointer : SLOW_TREE_FPS.touch), []);
  useEffect(() => { sample.current = { start: 0, drawn: 0, warm: performance.now(), strikes: 0 }; }, [active]);
  useFrame(({ gl }) => {
    if (!active || document.hidden) return;
    const now = performance.now();
    const s = sample.current;
    if (now - s.warm < 2000) return;
    if (!s.start) { s.start = now; s.drawn = pace.drawn; return; }
    const elapsed = now - s.start;
    if (elapsed < 2500) return;
    // Frames actually drawn, not animation callbacks: on fast screens the pacer skips some on purpose.
    const fps = (pace.drawn - s.drawn) * 1000 / elapsed;
    gl.domElement.dataset.treeFps = fps.toFixed(1);
    s.start = now; s.drawn = pace.drawn;
    s.strikes = shouldReduceQuality(fps, active, elapsed, slowBelow) ? s.strikes + 1 : 0;
    if (s.strikes >= 2) { s.strikes = 0; onSlow(); }
  });
  return null;
}

const WARMUP_SPOT = new THREE.Vector3(0, 0, 0);
const noop = () => undefined;

function Scene({ settings, isMobile, onReady }: { settings: TierSettings; isMobile: boolean; onReady: (coverUp: boolean) => void }) {
  const gentle = useMotionPreference() === 'gentle';
  useEffect(() => {
    if (gentle) setStates(previous => previous.map(() => ({ phase: 'hanging' })));
  }, [gentle]);

  const { plantCap } = settings;
  const visibleFruitCount = Math.min(18, COUPON_FRUITS.length);
  // Open with 18 distinct, instantly recognizable brands — no two marks from the
  // same family (Uber / Uber Eats) hang at the same time. Every omitted brand
  // enters through the same non-repeating replacement queue after a fruit falls.
  const initialBrandIndices = useMemo(() => {
    // Opening-facing slots lead with distinct red, blue, green, and orange
    // silhouettes. Wider marks stay separated while rear slots retain depth.
    return OPENING_LOGOS
      .map((logo) => COUPON_FRUITS.findIndex((fruit) => fruit.logo === logo))
      .filter((index) => index >= 0)
      .slice(0, visibleFruitCount);
  }, [visibleFruitCount]);


  const branchTips = useMemo(() => {
    return getBranchTips(visibleFruitCount);
  }, [visibleFruitCount]);
  const [logosReady, setLogosReady] = useState(false);
  // The coupons stay hidden until their shaders have compiled and their textures are on the GPU,
  // so the frame that shows all 18 for the first time doesn't stall the page.
  const [fruitsShown, setFruitsShown] = useState(false);
  const fruitsRef = useRef<THREE.Group>(null);
  const { gl } = useThree();
  const camera = useThree((state) => state.camera);
  const scene = useThree((state) => state.scene);
  const revealRef = useRef({ frames: 0, revealed: false });
  const reveal = useCallback((reason: 'logos' | 'safety') => {
    if (revealRef.current.revealed) return;
    revealRef.current.revealed = true;
    // Still under the opening's cover? Then the tree is simply there when the cover lifts.
    const root = document.documentElement;
    const coverUp = root.classList.contains('cd-intro') && !root.classList.contains('cd-iris');
    gl.domElement.dataset.treeRevealReason = reason;
    gl.domElement.dataset.treeRevealMs = performance.now().toFixed(1);
    window.__cdTreeReady = true;
    window.dispatchEvent(new Event('cd:tree-ready'));
    onReady(coverUp);
  }, [gl, onReady]);
  // A scene mounted under the opening must prove a full drawn frame; the inline
  // cap owns its fallback, rather than announcing a timer as live readiness.
  const underOpening = useRef(typeof document !== 'undefined' && document.documentElement.classList.contains('cd-intro')).current;
  useEffect(() => {
    if (underOpening) return;
    const timer = window.setTimeout(() => reveal('safety'), 3000);
    return () => window.clearTimeout(timer);
  }, [reveal, underOpening]);
  useEffect(() => {
    let active = true;
    openingLogoPreload.then((diagnostics) => {
      if (!active) return;
      const canvas = gl.domElement;
      canvas.dataset.treeLogoFailures = diagnostics.failed.join('|');
      canvas.dataset.treeLogoInvalid = diagnostics.invalid.join('|');
      canvas.dataset.treeSlotsFinite = String(branchTips.every(({ tip, faceOffset }) =>
        [tip.x, tip.y, tip.z, faceOffset].every(Number.isFinite)));
      setLogosReady(true);
    });
    return () => { active = false; };
  }, [branchTips, gl]);
  useEffect(() => {
    if (!logosReady || fruitsShown) return;
    const group = fruitsRef.current;
    if (!group) { setFruitsShown(true); return; }
    let active = true;
    void prepareHidden(gl, group, camera, scene).then(() => { if (active) setFruitsShown(true); });
    return () => { active = false; };
  }, [logosReady, fruitsShown, gl, camera, scene]);
  // useFrame runs before rendering. The second committed frame proves the first
  // full 18-fruit frame has already been drawn/uploaded before revealing it.
  useFrame(() => {
    if (!fruitsShown) return;
    revealRef.current.frames++;
    if (revealRef.current.frames < 2) return;
    gl.domElement.dataset.treeLogosReady = 'true';
    gl.domElement.dataset.treeDrawnLogos = String(OPENING_FRUITS.length);
    reveal('logos');
  });
  const [brandIndices, setBrandIndices] = useState(() => initialBrandIndices);
  const replacementQueueRef = useRef(
    COUPON_FRUITS.map((_, index) => index).filter((index) => !initialBrandIndices.includes(index)),
  );
  const shuffleRoundRef = useRef(1);
  const brandIndicesRef = useRef(brandIndices);

  useEffect(() => {
    brandIndicesRef.current = brandIndices;
  }, [brandIndices]);

  const updateBrandDebugState = useCallback(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas');
    if (!canvas) return;
    canvas.dataset.treeBrands = brandIndicesRef.current
      .map((brandIndex) => COUPON_FRUITS[brandIndex]?.brand ?? '')
      .filter(Boolean)
      .join('|');
    canvas.dataset.treeReplacementQueue = String(replacementQueueRef.current.length);
  }, []);

  const takeNextBrand = useCallback((currentBrandIndex: number) => {
    // Never hand back a brand that is already hanging elsewhere on the tree.
    const inUse = new Set(brandIndicesRef.current);
    inUse.delete(currentBrandIndex);
    const isFree = (index: number) => !inUse.has(index);

    for (let attempt = 0; attempt < 2; attempt++) {
      const queue = replacementQueueRef.current;
      const pick = queue.findIndex(isFree);
      if (pick >= 0) {
        const [chosen] = queue.splice(pick, 1);
        void preloadCouponLogos([COUPON_FRUITS[chosen]]);
        return chosen;
      }
      let seed = 0x9e3779b9 ^ shuffleRoundRef.current++;
      const nextRandom = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 0x100000000;
      };
      const round = COUPON_FRUITS.map((_, index) => index);
      for (let i = round.length - 1; i > 0; i--) {
        const j = Math.floor(nextRandom() * (i + 1));
        [round[i], round[j]] = [round[j], round[i]];
      }
      if (round[0] === currentBrandIndex && round.length > 1) {
        [round[0], round[1]] = [round[1], round[0]];
      }
      replacementQueueRef.current = round;
    }
    return replacementQueueRef.current.shift() ?? currentBrandIndex;
  }, []);


  useEffect(() => {
    updateBrandDebugState();
    const replaceOne = (event: Event) => {
      const detail = (event as CustomEvent<{ index?: number }>).detail;
      const rawIndex = detail?.index ?? 0;
      const idx = Math.max(0, Math.min(visibleFruitCount - 1, rawIndex));
      setBrandIndices((current) => {
        const next = [...current];
        next[idx] = takeNextBrand(current[idx]);
        brandIndicesRef.current = next;
        return next;
      });
      requestAnimationFrame(updateBrandDebugState);
    };
    window.addEventListener('tree3d-replace-brand', replaceOne);
    return () => window.removeEventListener('tree3d-replace-brand', replaceOne);
  }, [takeNextBrand, updateBrandDebugState, visibleFruitCount]);

  const donations = useFallingDonations();
  const donationIdxRef = useRef(0);
  const { shakeEvent, bumpWind } = useInteraction();

  const [states, setStates] = useState<CouponState[]>(() =>
    Array.from({ length: visibleFruitCount }, () => ({ phase: 'hanging' as const }))
  );

  const dropOne = useCallback(
    (idx: number) => {
      setStates((prev) => {
        if (prev[idx].phase !== 'hanging') return prev;
        const donation = donations[donationIdxRef.current % Math.max(1, donations.length)];
        donationIdxRef.current++;
        const next = [...prev];
        next[idx] = {
          phase: 'falling',
          startTime: performance.now() / 1000,
          donation,
        };
        return next;
      });
    },
    [donations]
  );

  // When each slot last started hanging (regrowth finished), and the last slot that fell.
  const hungAtRef = useRef<number[]>(Array.from({ length: visibleFruitCount }, () => -100));
  const lastDropRef = useRef(-1);
  const dropSlots = useCallback((prev: CouponState[]) => prev.map((s, i) => ({
    x: branchTips[i]?.tip.x ?? 0,
    z: branchTips[i]?.tip.z ?? 0,
    hanging: s.phase === 'hanging',
    hungAt: hungAtRef.current[i] ?? -100,
  })), [branchTips]);

  // Auto drops on timer: one coupon every 5s, a little longer than its donor's name moment
  // (MOMENT_SECONDS); each name then stays with its plant (founder request, Nov 16, 2026).
  // The logo facing the visitor falls (dropChoice), so every name follows a fall they can see.
  useEffect(() => {
    if (gentle || !logosReady || donations.length === 0) return;
    const interval = setInterval(() => {
      setStates((prev) => {
        const pick = pickDropSlot(dropSlots(prev), camera.position, lastDropRef.current, performance.now() / 1000);
        if (pick < 0) return prev;
        lastDropRef.current = pick;
        const donation = donations[donationIdxRef.current % donations.length];
        donationIdxRef.current++;
        const next = [...prev];
        next[pick] = { phase: 'falling', startTime: performance.now() / 1000, donation };
        return next;
      });
    }, AUTO_DROP_MS);
    return () => clearInterval(interval);
  }, [donations, logosReady, gentle, dropSlots, camera]);

  // Shake event → cascade drop 3-5 hanging coupons, front-facing ones first
  useEffect(() => {
    if (gentle || !logosReady || !shakeEvent) return;
    setStates((prev) => {
      const hangingIdx = prev.map((s, i) => (s.phase === 'hanging' ? i : -1)).filter((i) => i >= 0);
      if (hangingIdx.length === 0) return prev;
      const count = Math.min(hangingIdx.length, 3 + Math.floor(Math.random() * 3));
      const slots = dropSlots(prev);
      const shuffled = [...hangingIdx]
        .map((i) => ({ i, k: facing(slots[i], camera.position) + Math.random() * 0.6 }))
        .sort((a, b) => b.k - a.k)
        .slice(0, count)
        .map(({ i }) => i);
      const next = [...prev];
      shuffled.forEach((idx, n) => {
        const donation = donations[donationIdxRef.current % Math.max(1, donations.length)];
        donationIdxRef.current++;
        next[idx] = {
          phase: 'falling',
          startTime: performance.now() / 1000 + n * 0.1,
          donation,
        };
      });
      return next;
    });
    bumpWind(0.5);
  }, [shakeEvent, donations, bumpWind, logosReady, gentle, dropSlots, camera]);

  const handleLanded = useCallback((idx: number, restPos: THREE.Vector3) => {
    setStates((prev) => {
      if (prev[idx].phase !== 'falling') return prev;
      const donation = (prev[idx] as Extract<CouponState, { phase: 'falling' }>).donation;
      const next = [...prev];
      next[idx] = {
        phase: 'landed',
        landTime: performance.now() / 1000,
        donation,
        restPos: restPos.clone(),
      };
      return next;
    });
  }, []);

  const handleRegrown = useCallback((idx: number) => {
    setStates((prev) => {
      const cur = prev[idx];
      const next = [...prev];
      if (cur.phase === 'landed') {
        setBrandIndices((current) => {
          const next = [...current];
          next[idx] = takeNextBrand(current[idx]);
          brandIndicesRef.current = next;
          requestAnimationFrame(updateBrandDebugState);
          return next;
        });
        next[idx] = { phase: 'regrowing', startTime: performance.now() / 1000 };
      } else if (cur.phase === 'regrowing') {
        hungAtRef.current[idx] = performance.now() / 1000;
        next[idx] = { phase: 'hanging' };
      }
      return next;
    });
  }, [takeNextBrand, updateBrandDebugState]);

  return (
    <>
      <DayNightLights shadowSize={settings.shadowMapSize} />
      <directionalLight position={[0, 4, -8]} intensity={0.35} color="#FFD8A8" />
      <fog attach="fog" args={['#DCE6D5', 18, 45]} />

      <Sky gentle={gentle} />

      <Tree lowPower={settings.tier === 'low'} />
      <Ground y={GROUND_Y} />
      {!gentle && <HitZones />}
      {settings.fireflies && <Fireflies count={settings.fireflyCount} gentle={gentle} />}
      {settings.trunkRipple && !gentle && <TrunkRipple />}
      {!gentle && <Bird />}
      {!gentle && <AmbientBirds count={settings.ambientBirds} />}
      {/* The garden: where a coupon lands a dandelion or a cosmos grows and the donor's name arrives
          (seeds or a butterfly, taking turns); life on the hill moves quietly behind it. */}
      <PlantsLayer cap={plantCap} isMobile={isMobile} gentle={gentle} />
      {!gentle && <HillLife isMobile={isMobile} lowPower={settings.tier === 'low'} />}
      {/* Never drawn: puts the effects that appear later (a sprout where a coupon lands, the sparkle
          of a tap) into the first parallel compile, so their first appearance never stalls a frame. */}
      <group visible={false} position={[0, -40, 0]}>
        <PlantSprout id="warmup" position={[0, 0, 0]} archetype="dandelion" bornAt={0} seed={1} />
        <PlantSprout id="warmup-cosmos" position={[0, 0, 0]} archetype="cosmos" bornAt={0} seed={2} />
        <SparkleBurst position={WARMUP_SPOT} startTime={0} onDone={noop} />
      </group>

      <group ref={fruitsRef} visible={fruitsShown}>
      {logosReady && brandIndices.map((brandIndex, i) => (
        <CouponFruit
          key={i}
          index={i}
          branch={branchTips[i]}
          data={COUPON_FRUITS[brandIndex]}
          state={states[i]}
          groundY={GROUND_Y}
          onLanded={handleLanded}
          onRegrown={handleRegrown}
          onClickHanging={dropOne}
          isMobile={isMobile}
        />
      ))}
      </group>
    </>
  );
}

function WindTracker() {
  const { bumpWind } = useInteraction();
  const lastRef = useRef<{ x: number; y: number; t: number } | null>(null);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      // Mouse-only — touch swipes shouldn't shake the tree while scrolling.
      if (e.pointerType !== 'mouse') return;
      const now = performance.now();
      if (lastRef.current) {
        const dx = e.clientX - lastRef.current.x;
        const dy = e.clientY - lastRef.current.y;
        const dt = Math.max(1, now - lastRef.current.t);
        const v = Math.sqrt(dx * dx + dy * dy) / dt; // px/ms
        if (v > 0.5) bumpWind(Math.min(0.05, v * 0.01));
      }
      lastRef.current = { x: e.clientX, y: e.clientY, t: now };
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [bumpWind]);

  return null;
}

function readForcedTier(): DeviceTier | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const v = new URLSearchParams(window.location.search).get('tier3d');
    return v === 'low' || v === 'medium' || v === 'high' ? v : undefined;
  } catch {
    return undefined;
  }
}

export function Tree3DScene({ onReady }: { onReady?: () => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  // 0 = zoomed in, 1 = zoomed out. Start mostly out so one wheel gesture finishes it.
  const zoomProgressRef = useRef(0.7);
  const [inView, setInView] = useState(true);
  const isMobile = useIsMobile();
  const [tabVisible, setTabVisible] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden');

  // Tier is resolved synchronously on first render and never re-detected, so the
  // Canvas never re-initialises. `?tier3d=low|medium|high` forces a tier for QA.
  const forced = useMemo(() => readForcedTier(), []);
  const gentle = useMotionPreference() === 'gentle';
  const { settings: effectiveSettings, initialTier, requestDowngrade, step } = useDeviceTier(forced);

  // DPR follows the tier cap; changing it later only calls setPixelRatio in place.
  const dpr = useMemo<[number, number]>(() => {
    const max = effectiveSettings.dprCap;
    const d = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, max) : max;
    return [d, d];
  }, [effectiveSettings.dprCap]);
  const enablePost = false;
  // Antialias must be fixed at context creation time — derived from the first tier.
  const antialias = useMemo(
    () => true,
    [],
  );

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.05 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Pause render loop while tab is hidden — saves battery + CPU on mobile.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => setTabVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Mobile: keep canvas mounted and always animating while visible. Switching
  // frameloop or unmounting mid-scroll causes blink/jitter around the live bar.
  const mounted = true;

  // Scroll-to-zoom-then-release: desktop wheel only. Mobile keeps native scroll.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    if (isMobile) return;

    const WHEEL_SENSITIVITY = 0.006;

    const onWheel = (e: WheelEvent) => {
      if (window.scrollY > 4) return;
      const cur = zoomProgressRef.current;
      // Normalise Firefox line/page deltas to pixels.
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      if (dy > 0 && cur >= 1) return;
      if (dy < 0 && cur <= 0) return;
      zoomProgressRef.current = Math.max(0, Math.min(1, cur + dy * WHEEL_SENSITIVITY));
    };

    el.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      el.removeEventListener('wheel', onWheel);
    };
  }, [isMobile]);

  // Render while in view + tab visible. We no longer downgrade based on scroll
  // position on mobile — that caused visible pause/resume hitches.
  const effectiveInView = inView && tabVisible;

  return (
    <InteractionProvider>
      <div
        ref={wrapRef}
        className="absolute inset-0 w-full h-full"
        style={{
          touchAction: 'pan-y',
          contain: 'strict',
          willChange: 'transform',
        }}
        data-tree-tier={effectiveSettings.tier}
        data-tree-initial-tier={initialTier}
        data-tree-quality-step={step}
        data-tree-settings={JSON.stringify(effectiveSettings)}
        data-tree-shadow-size={effectiveSettings.shadowMapSize}
        data-tree-dpr-cap={effectiveSettings.dprCap}
        data-tree-leaves={effectiveSettings.leafCount}
        data-tree-fireflies={effectiveSettings.fireflyCount}
        data-tree-birds={effectiveSettings.ambientBirds}
        data-tree-plant-cap={effectiveSettings.plantCap}
        data-tree-trunk-ripple={!gentle && effectiveSettings.trunkRipple}
        data-tree-motion={gentle ? "gentle" : "full"}
        data-tree-active-birds={gentle ? 0 : effectiveSettings.ambientBirds}
        data-tree-rendering={effectiveInView ? "active" : "paused"}
      >
        {mounted ? (
          <Tree3DInner
            controlsRef={controlsRef}
            zoomProgressRef={zoomProgressRef}
            dpr={dpr}
            inView={effectiveInView}
            enablePost={enablePost}
            settings={effectiveSettings}
            antialias={antialias}
            isMobile={isMobile}
            onSlow={forced ? () => undefined : requestDowngrade}
            onReady={onReady}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-b from-[#BFD8E8] via-[#FFF2D8] to-[#D8E0CC]" />
        )}
        <RecipientStoryPanel />
        <TransparencyPopover />
      </div>
    </InteractionProvider>
  );
}


interface InnerProps {
  controlsRef: React.RefObject<OrbitControlsImpl>;
  zoomProgressRef: React.MutableRefObject<number>;
  dpr: [number, number];
  inView: boolean;
  enablePost: boolean;
  settings: TierSettings;
  antialias: boolean;
  isMobile: boolean;
  onSlow: () => void;
  onReady?: () => void;
}

function Tree3DInner({ controlsRef, zoomProgressRef, dpr, inView, enablePost, settings, antialias, isMobile, onSlow, onReady }: InnerProps) {
  const { spawnRipple, setParallaxBoost } = useInteraction();
  const gentle = useMotionPreference() === 'gentle';
  const [ready, setReady] = useState(false);
  // Under the opening's cover the canvas appears at once (the cover's own fade reveals it);
  // anywhere else the whole scene fades in together with the hero's headline.
  const [instant, setInstant] = useState(false);
  const sceneReady = useCallback((coverUp: boolean) => {
    setInstant(coverUp);
    setReady(true);
    onReady?.();
  }, [onReady]);
  const lastClickRef = useRef(0);
  // Fixed at first render so the WebGL context is never recreated.
  const initialShadows = useRef(settings.shadows).current;
  // No frame is drawn until the scene's shaders have compiled (see ShaderWarmup).
  const [compiled, setCompiled] = useState(false);
  const shadersCompiled = useCallback(() => setCompiled(true), []);

  return (
    <>
      <Canvas
        resize={{ offsetSize: true }}
        shadows={initialShadows ? { type: THREE.PCFSoftShadowMap } : false}
        dpr={dpr}
        frameloop={inView && compiled ? 'always' : 'never'}
        camera={{ position: isMobile ? [0, 4.4, 16] : [0, 4.0, 13], fov: isMobile ? 32 : 38 }}
        gl={{
          antialias,
          alpha: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.25,
        }}
        onCreated={({ gl }) => {
          // Each shader error check makes the page wait for the GPU; production skips them.
          gl.debug.checkShaderErrors = import.meta.env.DEV;
        }}
        style={{ background: 'transparent', opacity: ready ? 1 : 0, transition: instant ? 'none' : 'opacity .7s cubic-bezier(.4,0,.2,1)' }}
        onPointerDown={(e) => { if (e.pointerType === 'mouse') setParallaxBoost(true); }}
        onPointerUp={(e) => { if (e.pointerType === 'mouse') setParallaxBoost(false); }}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') setParallaxBoost(false); }}
        onClick={() => {
          if (gentle) return;
          spawnRipple();
          const now = performance.now();
          if (now - lastClickRef.current < 350) {
            window.dispatchEvent(new CustomEvent('tree3d-reset-camera'));
          }
          lastClickRef.current = now;
        }}
      >
        {/* PerformanceMonitor removed — was causing DPR rescaling flicker */}
        <FramePacer />
        <OrbitControls
          ref={controlsRef}
          enabled={!gentle}
          enablePan={false}
          enableZoom={false}
          enableDamping
          dampingFactor={0.08}
          minDistance={isMobile ? 12 : 9}
          maxDistance={60}
          minPolarAngle={Math.PI / 3}
          maxPolarAngle={Math.PI / 2.1}
          target={isMobile ? [0, 3.6, 0] : [0, 3.4, 0]}
          makeDefault
        />
        <TouchTurnsOnly controlsRef={controlsRef} />
        <CameraRig controlsRef={controlsRef} zoomProgressRef={zoomProgressRef} isMobile={isMobile} />
        {!gentle && <WindTracker />}
        <ShadowSwitch enabled={settings.shadows} />
        {/* Outside Suspense: the environment map is built while the model downloads. */}
        <ProceduralEnvironment />
        <Suspense fallback={null}>
          <Scene settings={settings} isMobile={isMobile} onReady={sceneReady} />
          {/* After Scene, so its effects (environment map, shadows) run before compiling. */}
          <ShaderWarmup onDone={shadersCompiled} />
          <PerfWatchdog onSlow={onSlow} active={inView && ready} />
        </Suspense>

      </Canvas>
    </>
  );
}

export default Tree3DScene;
