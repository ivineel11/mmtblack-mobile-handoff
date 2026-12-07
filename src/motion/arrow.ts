/**
 * The floating button's Arrow Downward icon (Figma 3259:20365, 24 x 24) and its motion: the arrow bobs down and up in a
 * loop while its two stems turn 360° around the shaft in faux 3D. Ported from Vineel's Arrow Down micro-interaction
 * (`icon-motion/` on branch `claude/project-thread-cylotv`, tuned 2026-12-02); the maths is the same, the drawing is
 * Figma's arrow.
 *
 * Figma's arrow (reference/floating-button-arrow.svg, the Bounds layer at 4.82, 4.5, 14.38 x 14.62) is one filled
 * outline. Its centre lines, drawn 1.5 wide with round caps, are:
 *   shaft        (12, 5.25)  → (12, 18.44)
 *   left stem    (12, 18.44) → (5.56, 12)
 *   right stem   (12, 18.44) → (18.44, 12)
 * (longer than the icon-motion file's, Material Symbols' thinner arrow; a unit test checks the rest pose against the
 * Bounds layer). Every frame is the same flat, one-colour drawing: the 3D is only in the maths.
 */

export const STROKE = 1.5;
export type Pt = { x: number; y: number };
export const TIP: Pt = { x: 12, y: 18.44 };
export const SHAFT_TOP: Pt = { x: 12, y: 5.25 };
/** Each stem's far end, relative to the tip */
export const STEM = { left: { x: -6.44, y: -6.44 }, right: { x: 6.44, y: -6.44 } } as const;

export type SpinStyle = 'shaft' | 'mirror' | 'twist';

export type StemFrame = {
  /** Far end of the stem after rotation and projection, in icon units */
  end: Pt;
  /** Drawn under the shaft (the stem has swung behind it) */
  behind: boolean;
  /** How far round to its back the stem has turned: 0 = facing you, 1 = fully behind */
  back: number;
  /** Width as a share of the stroke (the ribbon twist narrows it edge-on) */
  width: number;
};

/**
 * One stem at a given angle.
 * - twist:  the stem turns on its own length like a flat ribbon, narrowing to an edge (Edge-on width) and back.
 * - shaft:  the stem revolves around the shaft (a vertical axis through the tip): it swings toward you, crosses the
 *           shaft and comes round the far side. Vineel's pick.
 * - mirror: the same revolve, the right stem turning the other way, so the two stay mirror images.
 * `perspective` is the camera distance in icon units; `tiltDeg` looks at the revolve from a little above.
 */
export function stemAt(side: 'left' | 'right', angleDeg: number, style: SpinStyle, perspective: number, edgeOn: number, tiltDeg = 0): StemFrame {
  const d = STEM[side];
  const a = (angleDeg * Math.PI) / 180;
  if (style === 'twist') {
    const c = Math.cos(a);
    return { end: { x: TIP.x + d.x, y: TIP.y + d.y }, behind: false, back: Math.max(0, -c), width: edgeOn + (1 - edgeOn) * Math.abs(c) };
  }
  const x = d.x * Math.cos(a);
  const z = -d.x * Math.sin(a); // +angle turns the left stem toward the viewer first
  // Seen from a little above, an end coming toward you sits a little lower and one going away a little higher
  const t = (tiltDeg * Math.PI) / 180;
  const y = d.y + z * Math.sin(t);
  const depth = z * Math.cos(t);
  const s = perspective > 0 ? perspective / Math.max(perspective - depth, 1e-3) : 1;
  return {
    end: { x: TIP.x + x * s, y: TIP.y + y * s },
    behind: z < -1e-6,
    back: Math.max(0, -z / Math.abs(d.x)),
    width: 1,
  };
}

/**
 * A stem as a filled outline: a bar from the tip to its end with round caps, `width` wide as a share of the stroke. At
 * width 1 it is exactly a 1.5 stroke with round caps; edge-on, the caps become half-ellipses so it never gets shorter.
 */
export function stemOutline(from: Pt, to: Pt, width: number) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1e-6;
  const u = { x: dx / len, y: dy / len };
  const n = { x: -u.y, y: u.x };
  const across = (STROKE / 2) * Math.max(width, 0.01);
  const along = STROKE / 2;
  const rot = f((Math.atan2(u.y, u.x) * 180) / Math.PI);
  const p = (b: Pt, k: number) => `${f(b.x + n.x * across * k)} ${f(b.y + n.y * across * k)}`;
  return `M${p(from, 1)}L${p(to, 1)}A${along} ${f(across)} ${rot} 0 0 ${p(to, -1)}L${p(from, -1)}A${along} ${f(across)} ${rot} 0 0 ${p(from, 1)}Z`;
}

/** Cubic-bezier easing (CSS semantics), solved for x with Newton + bisection */
export function bezier([x1, y1, x2, y2]: readonly [number, number, number, number]) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (p: number) => {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    let t = p;
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - p;
      if (Math.abs(e) < 1e-7) return sy(t);
      const s = dx(t);
      if (Math.abs(s) < 1e-6) break;
      t -= e / s;
    }
    let lo = 0, hi = 1;
    t = p;
    for (let i = 0; i < 40; i++) {
      const e = sx(t) - p;
      if (Math.abs(e) < 1e-7) break;
      if (e > 0) hi = t;
      else lo = t;
      t = (lo + hi) / 2;
    }
    return sy(t);
  };
}

/**
 * One move: how far along it is (0 → 1, a spring may overshoot) at a time in seconds. `duration` is when the next move
 * starts; `settle` is when it has fully come to rest (a spring's tail runs past its duration).
 */
export type Timing = { duration: number; settle: number; at: (seconds: number) => number };

export const easing = (duration: number, curve: readonly [number, number, number, number]): Timing => {
  const e = bezier(curve);
  return { duration, settle: duration, at: (s) => (s <= 0 ? 0 : s >= duration ? 1 : e(s / duration)) };
};

export type ArrowMotion = {
  /** distance in icon units; hold and rest in seconds */
  bob: { distance: number; down: Timing; hold: number; up: Timing; rest: number };
  /** startAt and stagger in seconds; turns of 360° */
  spin: { motion: Timing; startAt: number; turns: number; stagger: number; style: SpinStyle; direction: 1 | -1 };
  depth: { perspective: number; tilt: number; edgeOn: number; backFade: number };
};

/** Length of one loop in seconds: until everything has come to rest, then the rest */
export function loopLength(m: ArrowMotion) {
  const upStart = m.bob.down.duration + m.bob.hold;
  const bob = Math.max(m.bob.down.settle, upStart + m.bob.up.settle);
  const spin = m.spin.startAt + Math.max(0, m.spin.stagger) + m.spin.motion.settle;
  return Math.max(bob, spin) + m.bob.rest;
}

export type ArrowFrame = {
  /** Vertical offset of the whole arrow in icon units (down is +) */
  y: number;
  left: StemFrame;
  right: StemFrame;
  /** 0 → 1 → 0 across the bob, for the reduced-motion fade */
  bobAmount: number;
};

/** The icon at time t (seconds into a loop) */
export function frameAt(t: number, m: ArrowMotion): ArrowFrame {
  const { down, up, hold, distance } = m.bob;
  // The two moves add up, so a spring's overshoot on the way down can still be settling as the arrow starts back up
  const amount = down.at(t) - up.at(t - down.duration - hold);
  const turn = (start: number) => 360 * m.spin.turns * m.spin.motion.at(t - start) * m.spin.direction;
  const leftAngle = turn(m.spin.startAt);
  let rightAngle = turn(m.spin.startAt + m.spin.stagger);
  if (m.spin.style === 'mirror') rightAngle = -rightAngle;
  const { perspective, edgeOn, tilt } = m.depth;
  return {
    y: distance * amount,
    left: stemAt('left', leftAngle, m.spin.style, perspective, edgeOn, tilt),
    right: stemAt('right', rightAngle, m.spin.style, perspective, edgeOn, tilt),
    bobAmount: Math.min(1, Math.max(0, amount)),
  };
}

const f = (n: number) => Math.round(n * 1000) / 1000;
export const line = (a: Pt, b: Pt) => `M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}`;
