export interface CanPose {
  x: number;
  y: number;
  s: number;
  rx: number;
  ry: number;
  rz: number;
}

export interface PoseSet {
  heroRest: CanPose;
  dive: { from: CanPose; to: CanPose };
  read: { from: CanPose; to: CanPose };
  tasting: { from: CanPose; to: CanPose };
  chill: { from: CanPose; to: CanPose };
  pour: { from: CanPose; to: CanPose };
  glass: { gx: number; gy: number; gs: number };
  readY: number;
}

export const VIEW = {
  y: 0,
  width: typeof window !== 'undefined' ? window.innerWidth : 1440,
  height: typeof window !== 'undefined' ? window.innerHeight : 900,
  maxScroll: 10000,
  isMobile: false,
  isShortPhone: false,
  isTouch: false,
};

export function refreshViewCache(): void {
  if (typeof window === 'undefined') return;
  VIEW.width = window.innerWidth;
  VIEW.height = window.innerHeight;
  VIEW.isMobile = VIEW.width < 768 || VIEW.width / Math.max(1, VIEW.height) < 0.8;
  VIEW.isShortPhone = VIEW.isMobile && VIEW.height / Math.max(1, VIEW.width) < 1.95;
  VIEW.isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  VIEW.maxScroll = Math.max(1, document.documentElement.scrollHeight - VIEW.height);
}

export const DESKTOP_POSES: PoseSet = {
  heroRest: { x: -0.01, y: -0.02, s: 0.62, rx: 0.06, ry: -0.18, rz: 0.14 },
  dive: {
    from: { x: -0.01, y: -0.02, s: 0.62, rx: 0.06, ry: -0.18, rz: 0.14 },
    to: { x: 0.17, y: 0.02, s: 0.61, rx: 0.14, ry: 0.55, rz: -0.22 },
  },
  read: {
    from: { x: 0.21, y: -0.04, s: 1.08, rx: 0.02, ry: Math.PI + 0.04, rz: 0.02 },
    to: { x: 0.21, y: 0.12, s: 1.08, rx: 0.02, ry: Math.PI + 0.04, rz: 0.02 },
  },
  tasting: {
    from: { x: 0.0, y: -0.04, s: 0.58, rx: 0.04, ry: 0.04, rz: 0.03 },
    to: { x: 0.0, y: -0.02, s: 0.60, rx: 0.02, ry: Math.PI * 0.12, rz: -0.02 },
  },
  chill: {
    from: { x: 0.0, y: -0.02, s: 0.66, rx: 0.02, ry: 0.0, rz: 0.0 },
    to: { x: 0.0, y: -0.02, s: 0.66, rx: 0.03, ry: 0.28, rz: 0.02 },
  },
  pour: {
    from: { x: 0.02, y: 0.16, s: 0.44, rx: 0.05, ry: 0.24, rz: -1.72 },
    to: { x: 0.02, y: 0.16, s: 0.44, rx: 0.05, ry: 0.24, rz: -2.14 },
  },
  glass: { gx: 0.12, gy: -0.22, gs: 0.48 },
  readY: 0.04,
};

export const MOBILE_POSES: PoseSet = {
  heroRest: { x: 0.0, y: -0.08, s: 0.46, rx: 0.06, ry: -0.14, rz: 0.1 },
  dive: {
    from: { x: 0.0, y: -0.06, s: 0.46, rx: 0.06, ry: -0.14, rz: 0.1 },
    to: { x: 0.04, y: 0.1, s: 0.42, rx: 0.12, ry: 0.48, rz: -0.18 },
  },
  read: {
    from: { x: 0.0, y: 0.14, s: 0.68, rx: 0.02, ry: Math.PI + 0.02, rz: 0.01 },
    to: { x: 0.0, y: 0.24, s: 0.68, rx: 0.02, ry: Math.PI + 0.02, rz: 0.01 },
  },
  tasting: {
    from: { x: 0.0, y: -0.02, s: 0.44, rx: 0.04, ry: 0.02, rz: 0.02 },
    to: { x: 0.0, y: 0.0, s: 0.46, rx: 0.02, ry: 0.2, rz: -0.02 },
  },
  chill: {
    from: { x: 0.0, y: -0.03, s: 0.48, rx: 0.02, ry: 0.0, rz: 0.0 },
    to: { x: 0.0, y: -0.03, s: 0.48, rx: 0.02, ry: 0.22, rz: 0.01 },
  },
  pour: {
    from: { x: -0.02, y: 0.14, s: 0.34, rx: 0.05, ry: 0.2, rz: -1.68 },
    to: { x: -0.02, y: 0.14, s: 0.34, rx: 0.05, ry: 0.2, rz: -2.08 },
  },
  glass: { gx: 0.08, gy: -0.22, gs: 0.38 },
  readY: 0.18,
};

export const MOBILE_SHORT_POSES: PoseSet = {
  ...MOBILE_POSES,
  heroRest: { x: 0.0, y: -0.09, s: 0.42, rx: 0.06, ry: -0.14, rz: 0.08 },
  read: {
    from: { x: 0.0, y: 0.16, s: 0.6, rx: 0.02, ry: Math.PI + 0.02, rz: 0.01 },
    to: { x: 0.0, y: 0.25, s: 0.6, rx: 0.02, ry: Math.PI + 0.02, rz: 0.01 },
  },
  glass: { gx: 0.06, gy: -0.24, gs: 0.33 },
};

export function choosePoseSet(): PoseSet {
  if (VIEW.isShortPhone) return MOBILE_SHORT_POSES;
  if (VIEW.isMobile) return MOBILE_POSES;
  return DESKTOP_POSES;
}

export const RIG = {
  pose: { ...DESKTOP_POSES.heroRest },
  intro: 0,
  story: 0,
  range: 0,
  bubbles: 0,
  dive: 0,
  deep: 0,
  spot: 0,
  read: 0,
  burst: 0,
  pop: 0,
  orbit: 0,
  frost: 0,
  fizz: 0,
  glass: 0,
  lock: 0,
  pour: 0,
  gx: DESKTOP_POSES.glass.gx,
  gy: DESKTOP_POSES.glass.gy,
  gs: DESKTOP_POSES.glass.gs,
  pourLipX: 0.08,
  pourLipY: 0.08,
  readY: DESKTOP_POSES.readY,
  vel: 0,
  wind: 1,
  rangeTop: 6000,
  rangeEnd: 7400,
  pointerX: 0,
  pointerY: 0,
  darkNav: false,
  activeSection: 'beers' as 'beers' | 'dive' | 'flavour' | 'shop',
};

export interface CanSlideSlot {
  off: number;
  side: 1 | -1;
}

export const SLIDER_STATE = {
  slidePos: 0,
  slideVel: 0,
  cans: Array.from({ length: 6 }, (_, i): CanSlideSlot => ({
    off: i === 0 ? 0 : 1,
    side: 1,
  })),
  garnishVersion: 0,
  garnishDir: 1 as 1 | -1,
  garnishLeaveStart: 0,
  garnishArriveStart: 0,
  garnishPrevBeer: -1,
};

export interface RangeBox {
  x: number; // viewport units from centre (-0.5..0.5)
  y: number; // viewport units from centre (0.5 top .. -0.5 bottom)
  s: number; // height / vh
  ready: boolean;
}

export const RANGE_BOXES: RangeBox[] = Array.from({ length: 6 }, () => ({
  x: 0,
  y: 0,
  s: 0.25,
  ready: false,
}));

export const LABEL_ROWS: Array<{
  top: number;
  descTop: number;
  descBottom: number;
  end: number;
}> = Array.from({ length: 6 }, () => ({
  top: 0.78,
  descTop: 0.64,
  descBottom: 0.36,
  end: 0.18,
}));

export const SECTION_TOPS: Record<string, number> = {
  hero: 0,
  dive: 900,
  read: 3600,
  flavour: 6400,
  chill: 8600,
  pour: 10600,
  range: 13500,
  sixpack: 14600,
  footer: 15600,
};

let cachedSoftwareGl: boolean | null = null;

export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = false;
    return false;
  }
}

// Callback registry for on-demand software WebGL wakeups when scroll/state updates
const renderListeners = new Set<() => void>();

export function subscribeRenderWakeup(cb: () => void): () => void {
  renderListeners.add(cb);
  return () => renderListeners.delete(cb);
}

export function wakeRenderer(): void {
  renderListeners.forEach((cb) => cb());
}
