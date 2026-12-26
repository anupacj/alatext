/**
 * Exact Liquid Glass Menu physics copied verbatim from `bilalgursen/liquid-glass` `engine.ts`
 * (Glass HQ's liquid-glass 0.0.2, MIT). Pure math — zero DOM/WebGL imports so native stays lean.
 */
export type SpringState = { x: number; v: number };

export const MENU_PHYSICS = {
  open: 0.94,
  openBounce: 0.18,
  close: 0.56,
  closeBounce: 0.1,
  reach: 0.43,
  reachBounce: 0.47,
  size: 0.33,
  sizeBounce: 0,
  reachAcross: 0.54,
  reachAcrossBounce: 0.28,
  sizeAcross: 0.58,
  sizeAcrossBounce: 0.2,
  round: 0.5,
  roundFrom: 0.55,
  roundUntil: 0.85,
  labelFrom: 0.01,
  labelTo: 0.12,
  labelBlur: 3,
  contentFrom: 0.3,
  contentTo: 0.7,
  closeFade: 0.12,
  contentBlur: 8,
  contentZoom: 0.22,
  contentZoomFrom: 0.45,
} as const;

export function springFrom(period: number, bounce: number) {
  return {
    omega: (2 * Math.PI) / Math.max(0.05, period),
    zeta: Math.max(0.05, 1 - bounce),
  };
}

export function stepSpring(
  s: SpringState,
  target: number,
  params: { omega: number; zeta: number },
  dt: number
) {
  const { omega, zeta } = params;
  const d = s.x - target;
  if (zeta > 0.9995) {
    const b = s.v + omega * d;
    const e = Math.exp(-omega * dt);
    s.x = target + (d + b * dt) * e;
    s.v = (s.v - omega * b * dt) * e;
  } else {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const b = (s.v + zeta * omega * d) / wd;
    const e = Math.exp(-zeta * omega * dt);
    const cos = Math.cos(wd * dt);
    const sin = Math.sin(wd * dt);
    s.x = target + (d * cos + b * sin) * e;
    s.v = (-zeta * omega * (d * cos + b * sin) + (-d * sin + b * cos) * wd) * e;
  }
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothRange(value: number, from: number, to: number): number {
  const t = clamp01((value - from) / Math.max(0.0001, to - from));
  return t * t * (3 - 2 * t);
}

export const MENU_SPRINGS = {
  openPace: springFrom(MENU_PHYSICS.open, MENU_PHYSICS.openBounce),
  closePace: springFrom(MENU_PHYSICS.close, MENU_PHYSICS.closeBounce),
  reach: springFrom(MENU_PHYSICS.reach, MENU_PHYSICS.reachBounce),
  size: springFrom(MENU_PHYSICS.size, MENU_PHYSICS.sizeBounce),
  reachAcross: springFrom(MENU_PHYSICS.reachAcross, MENU_PHYSICS.reachAcrossBounce),
  sizeAcross: springFrom(MENU_PHYSICS.sizeAcross, MENU_PHYSICS.sizeAcrossBounce),
};
