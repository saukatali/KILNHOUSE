import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  CanPose,
  choosePoseSet,
  PoseSet,
  refreshViewCache,
  RIG,
  SECTION_TOPS,
  VIEW,
  wakeRenderer,
} from './rig';
import { clamp, clamp01, damp, lerp, linearRamp, smoothstep } from '../utils/kilnhouse';

gsap.registerPlugin(ScrollTrigger);

export interface SectionLayoutMetrics {
  vh: number;
  maxScroll: number;
  dive: { top: number; height: number };
  read: { top: number; height: number };
  flavour: { top: number; height: number };
  chill: { top: number; height: number };
  pour: { top: number; height: number };
  range: { top: number; height: number };
  sixpack: { top: number; height: number };
  footer: { top: number; height: number };
}

let lenisInstance: Lenis | null = null;
let masterTrigger: ScrollTrigger | null = null;
let tickerFn: ((time: number) => void) | null = null;
let resizeTimer: number | null = null;
let lastWidth = 0;
let lastScrollY = 0;
let lastTime = 0;
let smoothedSkew = 0;
let currentLayout: SectionLayoutMetrics | null = null;

export function getLenis(): Lenis | null {
  return lenisInstance;
}

export function scrollToSection(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  if (lenisInstance) {
    lenisInstance.scrollTo(el, { duration: 1.25 });
  } else {
    el.scrollIntoView({ behavior: 'smooth' });
  }
}

export function scrollToTop(): void {
  if (lenisInstance) {
    lenisInstance.scrollTo(0, { duration: 1.3 });
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function lerpPose(a: CanPose, b: CanPose, t: number): CanPose {
  const u = clamp01(t);
  return {
    x: lerp(a.x, b.x, u),
    y: lerp(a.y, b.y, u),
    s: lerp(a.s, b.s, u),
    rx: lerp(a.rx, b.rx, u),
    ry: lerp(a.ry, b.ry, u),
    rz: lerp(a.rz, b.rz, u),
  };
}

/**
 * Pure, deterministic scroll-to-rig evaluator.
 * Eliminates GSAP multi-tween start-value drift when jumping between sections or resizing viewports.
 */
export function evaluateRigValues(
  scrollY: number,
  layout: SectionLayoutMetrics,
  P: PoseSet
): {
  story: number;
  dive: number;
  deep: number;
  spot: number;
  read: number;
  burst: number;
  orbit: number;
  frost: number;
  fizz: number;
  bubbles: number;
  glass: number;
  lock: number;
  pour: number;
  range: number;
  pose: CanPose;
} {
  const y = clamp(scrollY, 0, layout.maxScroll);
  const vh = Math.max(1, layout.vh);
  const pin = (h: number) => Math.max(vh * 0.5, h - vh);

  const K = layout.dive.top;
  const Rd = layout.read.top;
  const T = layout.flavour.top;
  const C = layout.chill.top;
  const Po = layout.pour.top;
  const R = layout.range.top;

  const divePin = pin(layout.dive.height);
  const readPin = pin(layout.read.height);
  const flavourPin = pin(layout.flavour.height);
  const chillPin = pin(layout.chill.height);
  const pourPin = pin(layout.pour.height);

  // Story presence (Hero -> Solo flight)
  const story = linearRamp(y, 0, Math.max(1, K));

  // 01 Dive In: rises cleanly inside #section-dive and drains completely before #section-read
  const diveIn = linearRamp(y, Math.max(0, K - 0.25 * vh), K + 0.36 * divePin);
  const diveOut = 1 - smoothstep(Math.max(0, Rd - 0.9 * vh), Rd - 0.05 * vh, y);
  const dive = clamp01(diveIn * diveOut);

  const deepIn = smoothstep(K + 0.58 * divePin, K + divePin + 0.1 * vh, y);
  const deep = clamp01(deepIn * diveOut);

  // 02 Read The Can: dark spotlight room & word-by-word scan
  const spotIn = smoothstep(Math.max(0, Rd - 0.85 * vh), Rd, y);
  const spotOut = 1 - smoothstep(Math.max(0, T - 0.85 * vh), T - 0.05 * vh, y);
  const spot = clamp01(spotIn * spotOut);
  const read = linearRamp(y, Rd, Rd + 0.92 * readPin);

  // 03 Flavour: burst + orbital ingredient storm (strictly zero outside #section-flavour)
  const burstIn = smoothstep(Math.max(0, T - 0.55 * vh), T + 0.15 * vh, y);
  const burstOut = 1 - smoothstep(Math.max(0, C - 0.85 * vh), C - 0.1 * vh, y);
  const burst = clamp01(burstIn * burstOut);
  const orbit = linearRamp(y, T, T + flavourPin);

  // 04 Served Ice Cold: frost beads stay full in Chill, ease to subtle chill (0.42) in Pour, clear in Range
  const frostIn = smoothstep(Math.max(0, C - 0.55 * vh), C + 0.25 * vh, y);
  const frostPourEase = lerp(1, 0.42, smoothstep(Math.max(0, Po - 0.5 * vh), Po + 0.25 * vh, y));
  const frostOut = 1 - smoothstep(Math.max(0, R - vh), R - 0.1 * vh, y);
  const frost = clamp01(frostIn * frostPourEase * frostOut);

  const fizz = linearRamp(y, C, C + 0.65 * chillPin) * (1 - smoothstep(Math.max(0, Po - 0.7 * vh), Po, y));
  const bubbles = linearRamp(y, C, C + chillPin) * (1 - smoothstep(Math.max(0, Po - 0.7 * vh), Po, y));

  // 05 The Perfect Pour
  const glassIn = smoothstep(Math.max(0, Po - 0.35 * vh), Po + 0.35 * vh, y);
  const rangeOut = 1 - smoothstep(Math.max(0, R - vh), R - 0.1 * vh, y);
  const glass = clamp01(glassIn * rangeOut);

  const lockIn = smoothstep(Math.max(0, Po - 0.25 * vh), Po + 0.4 * vh, y);
  const lock = clamp01(lockIn * rangeOut);
  const pour = linearRamp(y, Po + 0.05 * pourPin, Po + 0.92 * pourPin) * rangeOut;

  // 06 The Line-Up
  const range = smoothstep(Math.max(0, R - vh), R - 0.04 * vh, y);

  // Piecewise continuous pose choreography matching every section seamlessly
  let pose: CanPose = { ...P.dive.from };

  if (y <= Rd - vh) {
    // Hero -> Dive In
    const tDive = smoothstep(K + 0.05 * divePin, K + 0.9 * divePin, y);
    pose = lerpPose(P.dive.from, P.dive.to, tDive);
  } else if (y <= Rd) {
    // Transition Dive -> Read
    const t = smoothstep(Rd - vh, Rd, y);
    pose = lerpPose(P.dive.to, P.read.from, t);
  } else if (y <= T - vh) {
    // Read The Can scroll
    const t = linearRamp(y, Rd, Rd + readPin);
    pose = lerpPose(P.read.from, P.read.to, t);
  } else if (y <= T) {
    // Transition Read -> Flavour
    const t = smoothstep(T - vh, T, y);
    pose = lerpPose(P.read.to, P.tasting.from, t);
  } else if (y <= C - vh) {
    // Flavour storm
    const t = linearRamp(y, T, T + flavourPin);
    pose = lerpPose(P.tasting.from, P.tasting.to, t);
  } else if (y <= C) {
    // Transition Flavour -> Ice Cold
    const t = smoothstep(C - vh, C, y);
    pose = lerpPose(P.tasting.to, P.chill.from, t);
  } else if (y <= Po - vh) {
    // Ice Cold
    const t = linearRamp(y, C, C + chillPin);
    pose = lerpPose(P.chill.from, P.chill.to, t);
  } else if (y <= Po) {
    // Transition Ice Cold -> Perfect Pour
    const t = smoothstep(Po - vh, Po, y);
    pose = lerpPose(P.chill.to, P.pour.from, t);
  } else {
    // Perfect Pour tilt progression
    const t = linearRamp(y, Po, Po + 0.9 * pourPin);
    pose = lerpPose(P.pour.from, P.pour.to, t);
  }

  return {
    story,
    dive,
    deep,
    spot,
    read,
    burst,
    orbit,
    frost,
    fizz,
    bubbles,
    glass,
    lock,
    pour,
    range,
    pose,
  };
}

function applyScrollToRig(y: number): void {
  if (!currentLayout) return;
  const P = choosePoseSet();
  const res = evaluateRigValues(y, currentLayout, P);

  RIG.story = res.story;
  RIG.dive = res.dive;
  RIG.deep = res.deep;
  RIG.spot = res.spot;
  RIG.read = res.read;
  RIG.burst = res.burst;
  RIG.orbit = res.orbit;
  RIG.frost = res.frost;
  RIG.fizz = res.fizz;
  RIG.bubbles = res.bubbles;
  RIG.glass = res.glass;
  RIG.lock = res.lock;
  RIG.pour = res.pour;
  RIG.range = res.range;

  RIG.pose.x = res.pose.x;
  RIG.pose.y = res.pose.y;
  RIG.pose.s = res.pose.s;
  RIG.pose.rx = res.pose.rx;
  RIG.pose.ry = res.pose.ry;
  RIG.pose.rz = res.pose.rz;

  updateNavStateFromScroll(y);
}

export function buildDirector(): void {
  if (typeof window === 'undefined') return;
  refreshViewCache();

  if (masterTrigger) {
    masterTrigger.kill();
    masterTrigger = null;
  }

  const vh = Math.max(1, VIEW.height);
  const P = choosePoseSet();

  RIG.gx = P.glass.gx;
  RIG.gy = P.glass.gy;
  RIG.gs = P.glass.gs;
  RIG.readY = P.readY;

  const measure = (id: string, fallback: number) => {
    const el = document.getElementById(id);
    if (!el) return { top: fallback, height: vh * 2.5 };
    const rect = el.getBoundingClientRect();
    return {
      top: rect.top + window.scrollY,
      height: el.offsetHeight || vh * 2.5,
    };
  };

  const dive = measure('section-dive', vh);
  const read = measure('section-read', dive.top + dive.height);
  const flavour = measure('section-flavour', read.top + read.height);
  const chill = measure('section-chill', flavour.top + flavour.height);
  const pour = measure('section-pour', chill.top + chill.height);
  const range = measure('section-range', pour.top + pour.height);
  const sixpack = measure('section-sixpack', range.top + range.height);
  const footer = measure('section-footer', sixpack.top + sixpack.height);

  SECTION_TOPS.hero = 0;
  SECTION_TOPS.dive = dive.top;
  SECTION_TOPS.read = read.top;
  SECTION_TOPS.flavour = flavour.top;
  SECTION_TOPS.chill = chill.top;
  SECTION_TOPS.pour = pour.top;
  SECTION_TOPS.range = range.top;
  SECTION_TOPS.sixpack = sixpack.top;
  SECTION_TOPS.footer = footer.top;

  RIG.rangeTop = range.top;
  RIG.rangeEnd = range.top + range.height;

  const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
  VIEW.maxScroll = maxScroll;

  currentLayout = {
    vh,
    maxScroll,
    dive,
    read,
    flavour,
    chill,
    pour,
    range,
    sixpack,
    footer,
  };

  masterTrigger = ScrollTrigger.create({
    start: 0,
    end: maxScroll,
    onUpdate: (self) => {
      const y = self.scroll();
      VIEW.y = y;
      applyScrollToRig(y);
      wakeRenderer();
    },
  });

  // Immediately evaluate current scroll position
  const curY = window.scrollY;
  VIEW.y = curY;
  applyScrollToRig(curY);
  wakeRenderer();
}

function updateNavStateFromScroll(y: number): void {
  const vh = Math.max(1, VIEW.height);
  const triggerY = y + vh * 0.45;

  if (triggerY >= SECTION_TOPS.range) {
    RIG.activeSection = 'shop';
  } else if (triggerY >= SECTION_TOPS.flavour) {
    RIG.activeSection = 'flavour';
  } else if (triggerY >= SECTION_TOPS.dive) {
    RIG.activeSection = 'dive';
  } else {
    RIG.activeSection = 'beers';
  }

  // Dark nav smoked glass over Read, Chill, Pour, SixPack, Footer
  const inRead = triggerY >= SECTION_TOPS.read - vh * 0.3 && triggerY < SECTION_TOPS.flavour - vh * 0.25;
  const inChillOrPour = triggerY >= SECTION_TOPS.chill - vh * 0.25 && triggerY < SECTION_TOPS.range - vh * 0.25;
  const inSixOrFooter = triggerY >= SECTION_TOPS.sixpack - vh * 0.2;
  RIG.darkNav = inRead || inChillOrPour || inSixOrFooter;
}

export function initScrollDirector(): () => void {
  if (typeof window === 'undefined') return () => {};

  refreshViewCache();
  lastWidth = VIEW.width;
  lastScrollY = window.scrollY;
  lastTime = performance.now();

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Use Lenis smooth scroll on desktop pointer devices; keep native momentum on touch
  if (!VIEW.isTouch && !prefersReduced) {
    lenisInstance = new Lenis({
      lerp: 0.085,
      wheelMultiplier: 0.95,
      smoothWheel: true,
    });

    lenisInstance.on('scroll', () => {
      const y = window.scrollY;
      VIEW.y = y;
      applyScrollToRig(y);
      ScrollTrigger.update();
      wakeRenderer();
    });
  }

  const onNativeScroll = () => {
    const y = window.scrollY;
    VIEW.y = y;
    applyScrollToRig(y);
    ScrollTrigger.update();
    wakeRenderer();
  };
  window.addEventListener('scroll', onNativeScroll, { passive: true });

  // IntersectionObserver for velocity-driven giant display type
  const visibleVType = new Set<HTMLElement>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        if (e.isIntersecting) visibleVType.add(el);
        else visibleVType.delete(el);
      }
    },
    { rootMargin: '25% 0px 25% 0px' }
  );

  const scanVType = () => {
    document.querySelectorAll<HTMLElement>('.kiln-vtype').forEach((el) => observer.observe(el));
  };
  scanVType();

  gsap.ticker.lagSmoothing(0);
  let tickCount = 0;

  tickerFn = (time: number) => {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (lenisInstance) {
      lenisInstance.raf(time * 1000);
    }

    const curY = window.scrollY;
    if (Math.abs(curY - VIEW.y) > 0.5) {
      VIEW.y = curY;
      applyScrollToRig(curY);
      wakeRenderer();
    }

    const rawVel = (curY - lastScrollY) / dt;
    lastScrollY = curY;
    RIG.vel = damp(RIG.vel, rawVel, 10, dt);
    if (Math.abs(RIG.vel) < 0.5) RIG.vel = 0;

    // Storm wind responds to scroll speed
    const targetWind = 1 + Math.min(2.6, Math.abs(RIG.vel) / 650);
    const windRate = targetWind > RIG.wind ? 5 : 1.4;
    RIG.wind = damp(RIG.wind, targetWind, windRate, dt);

    // Velocity skew & variable-width stretch on visible giant display words
    if (!prefersReduced) {
      const targetSkew = clamp(RIG.vel * -0.0014, -2.5, 2.5);
      const nextSkew = damp(smoothedSkew, targetSkew, 8, dt);
      if (Math.abs(nextSkew - smoothedSkew) > 0.01) {
        smoothedSkew = nextSkew;
        const stretch = Math.min(46, Math.abs(smoothedSkew) * 18);
        visibleVType.forEach((el) => {
          el.style.setProperty('--vskew', `${smoothedSkew.toFixed(2)}deg`);
          el.style.setProperty('--vst', stretch.toFixed(1));
        });
      }
    }

    tickCount++;
    if (tickCount % 120 === 0) {
      scanVType();
    }
  };

  gsap.ticker.add(tickerFn, false, true);

  // Pointer tracking for 3D parallax & character eyes
  const onPointerMove = (e: PointerEvent) => {
    RIG.pointerX = clamp((e.clientX / Math.max(1, VIEW.width)) * 2 - 1, -1, 1);
    RIG.pointerY = clamp(-((e.clientY / Math.max(1, VIEW.height)) * 2 - 1), -1, 1);
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  // Build immediately and rebuild once fonts settle
  buildDirector();
  const initialBuildTimer = window.setTimeout(() => buildDirector(), 120);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      window.setTimeout(() => buildDirector(), 80);
    });
  }

  const onResize = () => {
    const newW = window.innerWidth;
    if (VIEW.isTouch && Math.abs(newW - lastWidth) < 2) {
      return; // Ignore mobile URL bar height changes
    }
    lastWidth = newW;
    buildDirector();
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      buildDirector();
      ScrollTrigger.refresh();
    }, 180);
  };
  window.addEventListener('resize', onResize, { passive: true });

  return () => {
    window.clearTimeout(initialBuildTimer);
    if (resizeTimer) window.clearTimeout(resizeTimer);
    window.removeEventListener('scroll', onNativeScroll);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('resize', onResize);
    if (tickerFn) gsap.ticker.remove(tickerFn);
    if (lenisInstance) {
      lenisInstance.destroy();
      lenisInstance = null;
    }
    if (masterTrigger) masterTrigger.kill();
    observer.disconnect();
  };
}
