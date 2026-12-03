export function clamp(v: number, min = 0, max = 1): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function seg(t: number, a: number, b: number): number {
  if (b === a) return t >= b ? 1 : 0;
  return clamp((t - a) / (b - a), 0, 1);
}

export function easeOutCubic(t: number): number {
  const u = 1 - clamp(t);
  return 1 - u * u * u;
}

export function easeOutQuart(t: number): number {
  const u = 1 - clamp(t);
  return 1 - u * u * u * u;
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBack(t: number, s = 1.70158): number {
  const x = clamp(t) - 1;
  return 1 + (s + 1) * x * x * x + s * x * x;
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const k = clamp(t);
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  const r = Math.round(lerp(r1, r2, k));
  const g = Math.round(lerp(g1, g2, k));
  const b = Math.round(lerp(b1, b2, k));
  return `rgb(${r}, ${g}, ${b})`;
}

export interface ViewportMetrics {
  vw: number;
  vh: number;
  u: number;
  uM: number;
  isMobile: boolean;
}

export function getViewportMetrics(vw: number, vh: number): ViewportMetrics {
  const isMobile = vw < 820 && vh > vw;
  return {
    vw,
    vh,
    u: Math.min(vw / 1440, vh / 900),
    uM: Math.min(vw / 390, vh / 844),
    isMobile,
  };
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getHeroFrameRect(vw: number, vh: number, isMobile: boolean): Rect {
  if (isMobile) {
    const s = Math.min(1.9 * vw, 1.15 * vh) / 1920;
    const w = 1920 * s;
    const h = 1080 * s;
    return {
      x: (vw - w) / 2,
      y: 0.46 * vh - h / 2,
      w,
      h,
    };
  }
  const s = Math.max(vw / 1920, vh / 1080);
  const w = 1920 * s;
  const h = 1080 * s;
  return {
    x: (vw - w) / 2,
    y: (vh - h) / 2,
    w,
    h,
  };
}

export interface JarPose {
  x: number;
  y: number;
  h: number;
  rz: number;
}

export function lerpPose(a: JarPose, b: JarPose, t: number): JarPose {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    h: lerp(a.h, b.h, t),
    rz: lerp(a.rz, b.rz, t),
  };
}

export function getHeroJarPose(
  vw: number,
  vh: number,
  isMobile: boolean,
  glbAspect = 0.735
): JarPose {
  const frame = getHeroFrameRect(vw, vh, isMobile);
  const bodyWidth = 0.209 * frame.w;
  const h = bodyWidth / (glbAspect || 0.735);
  const bottom = frame.y + 0.8 * frame.h;
  const x = frame.x + 0.4995 * frame.w;
  const y = bottom - h / 2;
  return { x, y, h, rz: 0 };
}

export function getOrbitJarPose(m: ViewportMetrics): JarPose {
  if (m.isMobile) {
    return {
      x: m.vw / 2,
      y: 0.4 * m.vh,
      h: 210 * m.uM,
      rz: -15,
    };
  }
  return {
    x: m.vw / 2,
    y: 0.455 * m.vh,
    h: 420 * m.u,
    rz: -15,
  };
}

export function getCarouselJarPose(m: ViewportMetrics): JarPose {
  if (m.isMobile) {
    return {
      x: m.vw / 2,
      y: 0.43 * m.vh,
      h: 230 * m.uM,
      rz: 0,
    };
  }
  return {
    x: m.vw / 2,
    y: 0.45 * m.vh,
    h: 340 * m.u,
    rz: 0,
  };
}

export function interpTable(table: number[], dAbs: number): number {
  if (dAbs <= 0) return table[0];
  const last = table.length - 1;
  if (dAbs >= last) return table[last];
  const i = Math.floor(dAbs);
  const f = dAbs - i;
  return lerp(table[i], table[i + 1], f);
}
