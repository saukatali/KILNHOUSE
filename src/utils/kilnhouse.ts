export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function clamp(x: number, min: number, max: number): number {
  return x < min ? min : x > max ? max : x;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function damp(current: number, target: number, rate: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-rate * dt));
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function wrapIndex(index: number, length: number): number {
  return ((index % length) + length) % length;
}

/**
 * Computes shortest signed step delta from `from` to `to` in a circular ring of `length`.
 */
export function shortestStep(from: number, to: number, length: number): number {
  const a = wrapIndex(from, length);
  const b = wrapIndex(to, length);
  let diff = b - a;
  if (diff > length / 2) diff -= length;
  if (diff < -length / 2) diff += length;
  return diff;
}

/**
 * Six-pack pricing formula from Kilnhouse spec:
 * 12% discount, rounded upward to a price ending in 9.
 * Example: 1360 -> 1360 * 0.88 = 1196.8 -> ceil((1196.8 + 1)/10)*10 - 1 = 1199.
 */
export function packPrice(sum: number): number {
  if (sum <= 0) return 0;
  return Math.ceil((sum * 0.88 + 1) / 10) * 10 - 1;
}

/**
 * Indian INR digit grouping (e.g. 1360 -> ₹1,360, 123456 -> ₹1,23,456).
 */
export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  const str = String(Math.abs(rounded));
  const sign = rounded < 0 ? '-' : '';
  if (str.length <= 3) return `${sign}₹${str}`;
  const lastThree = str.slice(-3);
  const rest = str.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${sign}₹${rest},${lastThree}`;
}

/**
 * Live taproom open/closed status in Asia/Kolkata time.
 * Open Wed (3) – Sun (0), 16:00 – 23:00 IST.
 */
export function getTaproomStatus(date: Date = new Date()): {
  isOpen: boolean;
  label: string;
} {
  // Convert to Asia/Kolkata (+05:30) reliably in all environments
  const utcMs = date.getTime() + date.getTimezoneOffset() * 60000;
  const ist = new Date(utcMs + 5.5 * 3600000);
  const day = ist.getDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  const hour = ist.getHours();

  const isOpenDay = day === 0 || day >= 3; // Sun, Wed, Thu, Fri, Sat
  const tomorrow = (day + 1) % 7;
  const isTomorrowOpen = tomorrow === 0 || tomorrow >= 3;

  if (isOpenDay && hour >= 16 && hour < 23) {
    return { isOpen: true, label: 'Open now · till 11 pm' };
  }
  if (isOpenDay && hour < 16) {
    return { isOpen: false, label: 'Opens today at 4 pm' };
  }
  if (isTomorrowOpen) {
    return { isOpen: false, label: 'Closed · opens tomorrow, 4 pm' };
  }
  return { isOpen: false, label: 'Closed · back Wednesday, 4 pm' };
}

/**
 * Pour section physics metrics derived from scroll progress (0..1).
 */
export function computePourMetrics(pour: number): {
  fill: number;
  liquidY: number;
  head: number;
  headCm: number;
  fillPercent: number;
  flow: number;
  activeStep: number;
} {
  const p = clamp01(pour);
  const fill = smoothstep(0.12, 0.84, p);
  const liquidY = 0.065 + (0.84 - 0.065) * fill;
  const head = smoothstep(0.32, 0.96, p) * 0.14;
  const headCm = Number((head * 15.8).toFixed(1));
  const fillPercent = Math.round(fill * 100);
  const flowIn = smoothstep(0.06, 0.12, p);
  const flowOut = 1 - smoothstep(0.81, 0.87, p);
  const flow = clamp01(flowIn * flowOut);
  const activeStep = p < 0.28 ? 0 : p < 0.66 ? 1 : 2;
  return { fill, liquidY, head, headCm, fillPercent, flow, activeStep };
}

/**
 * Read-the-can line spotlight tracker (normalized 0..1 along label Y).
 */
export function computeReadLitRow(
  readProgress: number,
  rows: { top: number; descTop: number; descBottom: number; end: number }
): number {
  const r = clamp01(readProgress);
  if (r < 0.1) return lerp(rows.top, rows.descTop, r / 0.1);
  if (r < 0.86) return lerp(rows.descTop, rows.descBottom, (r - 0.1) / 0.76);
  return lerp(rows.descBottom, rows.end, (r - 0.86) / 0.14);
}

/**
 * Normalized linear ramp helper (0 before start, 1 after end).
 */
export function linearRamp(value: number, start: number, end: number): number {
  if (end <= start) return value >= end ? 1 : 0;
  return clamp01((value - start) / (end - start));
}

/**
 * Solves can centre (x, y) in viewport units (x in viewport-width, y in viewport-height)
 * so that the tilted can's pouring lip sits directly above the pint glass rim.
 */
export function solveLipOverRim(
  rz: number,
  canScale: number,
  gx: number,
  gy: number,
  gs: number,
  aspect = 16 / 9
): { x: number; y: number; lipX: number; lipY: number } {
  // Pouring lip sits at the lower side of the top rim in local can units
  const localLipX = 0.16 * canScale;
  const localLipY = 0.48 * canScale;
  const cos = Math.cos(rz);
  const sin = Math.sin(rz);

  // Rotated lip offset in world-height units
  const rotLipH_X = localLipX * cos - localLipY * sin;
  const rotLipH_Y = localLipX * sin + localLipY * cos;

  const safeAspect = Math.max(0.4, aspect);
  // Target lip sits slightly left-of-center above the glass rim
  const lipX = gx - (gs * 0.09) / safeAspect;
  const lipY = gy + gs * 0.62;

  return {
    x: lipX - rotLipH_X / safeAspect,
    y: lipY - rotLipH_Y,
    lipX,
    lipY,
  };
}

/**
 * Deterministic seeded PRNG (Mulberry32) for consistent splats, droplets, and particles.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates an organic ink-splat SVG path + flung droplets (matches Flavour section).
 */
export function generateSplatData(seed: number): {
  path: string;
  drops: Array<{ cx: number; cy: number; r: number }>;
} {
  const rand = mulberry32(seed);
  const spikes: Array<{ angle: number; amp: number; width: number }> = [];
  for (let i = 0; i < 9; i++) {
    spikes.push({
      angle: (i / 9) * Math.PI * 2 + (rand() - 0.5) * 0.48,
      amp: 14 + rand() * 30,
      width: 0.12 + rand() * 0.16,
    });
  }

  const pts: Array<[number, number]> = [];
  const count = 140;
  const baseR = 54;
  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2;
    let r = baseR + Math.sin(theta * 3 + seed) * 3.5;
    for (const s of spikes) {
      let d = theta - s.angle;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      r += s.amp * Math.exp(-(d * d) / (2 * s.width * s.width));
    }
    const x = 100 + Math.cos(theta) * r;
    const y = 100 + Math.sin(theta) * r;
    pts.push([x, y]);
  }

  const path =
    pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`)
      .join(' ') + ' Z';

  const drops: Array<{ cx: number; cy: number; r: number }> = [];
  for (let i = 0; i < 6; i++) {
    const spike = spikes[i % spikes.length];
    const dist = baseR + spike.amp + 8 + rand() * 14;
    const angle = spike.angle + (rand() - 0.5) * 0.2;
    drops.push({
      cx: Number((100 + Math.cos(angle) * dist).toFixed(1)),
      cy: Number((100 + Math.sin(angle) * dist).toFixed(1)),
      r: Number((2.2 + rand() * 3.6).toFixed(1)),
    });
  }

  return { path, drops };
}

/**
 * Validates an email address cleanly for the footer newsletter form.
 */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}
