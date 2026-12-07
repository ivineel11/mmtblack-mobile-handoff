import { motionValue } from 'motion/react';
import { GEM_TURN } from './gemLoop';
import { clipValue } from './intro';

/**
 * The gem's turn as an angle, so it can turn at any speed: in the loader (each loop as the
 * Blender render turns it), then one more loop as it flies, at the loader's own speed, ending
 * facing front at the top (Vineel, 2026-11-26; an optional slow loop can follow).
 *
 * The sprite holds one 360° turn about the gem's upright axis in 71 frames, eased in and out
 * by Blender. Measured from the frames (how wide the star's side points are in each), that
 * easing is cubic-bezier(0.44, 0, 0.56, 1) over the 71 frames: the star is edge-on at frames
 * 24 and 45 and faces the front again at 34.5. Reading the sprite through that curve turns
 * an angle into a frame, so an even speed looks even.
 */

/** Angle in turns: whole numbers are the rest pose (facing front) */
export const gemAngle = motionValue(0);
/** The part added after the loader: the flight's turn (and the optional loop at the top; Boot sets it) */
export const spinTurns = motionValue(0);

// The render's easing, cubic-bezier(0.44, 0, 0.56, 1): its y is smoothstep in the curve's own parameter
const X1 = 0.44;
const X2 = 0.56;
const curveX = (s: number) => 3 * (1 - s) * (1 - s) * s * X1 + 3 * (1 - s) * s * s * X2 + s * s * s;
const curveY = (s: number) => s * s * (3 - 2 * s);

/** How far through the sprite (0 → 1) → the angle the render shows there (0 → 1 turn) */
export function renderAngle(p: number) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const s = (lo + hi) / 2;
    if (curveX(s) < p) lo = s;
    else hi = s;
  }
  return curveY((lo + hi) / 2);
}

/** An angle (turns) → the sprite frame that shows it, with a fraction for blending to the next */
export function frameAt(angle: number) {
  const a = angle - Math.floor(angle);
  if (a < 1e-6 || a > 1 - 1e-6) return 0;
  // smoothstep's inverse gives the curve's parameter, then its x is how far through the sprite
  const s = 0.5 - Math.sin(Math.asin(1 - 2 * a) / 3);
  return curveX(s) * (GEM_TURN.frames - 1);
}

/** True when the gem is in its rest pose (facing front) */
export const atRest = (angle: number) => {
  const a = angle - Math.floor(angle);
  return a < 1e-4 || a > 1 - 1e-4;
};

// The loader's turn (the Gem turn clip, 0 → 1 through the render; held loops start again at
// 0, which is the same pose as 1) plus whatever spin follows
const loaderTurn = clipValue('Loader.Gem turn', 'turn');
const update = () => gemAngle.set(renderAngle(loaderTurn.get()) + spinTurns.get());
loaderTurn.on('change', update);
spinTurns.on('change', update);

// ── After the loader: the flight's turn, then still (or a slow loop) ────────────────

export type Spin = {
  /** Whole turns while flying, so it always lands facing front (0 = it flies at rest) */
  turns: number;
  /**
   * How those turns are timed. 'loader': each one exactly like a loop of the loader (the
   * render's own easing, `turnTime` seconds per turn) from take-off, so it may finish a little
   * after the gem has landed (Vineel, 2026-11-26: the fitted turn was too fast). 'flight':
   * fitted into the flight (spinUp, slowDown), ending as the gem settles.
   */
  pace: 'loader' | 'flight';
  /** Seconds per turn at the loader's speed: the Loader · Gem turn clip's length */
  turnTime: number;
  /** 'flight' pace: seconds to spin up from rest as the gem takes off */
  spinUp: number;
  /** 'flight' pace: seconds to slow down, ending as the gem settles at the top */
  slowDown: number;
  /** After its turns: the slow loop's turns per second (0 = it stays still, facing front; Vineel, 2026-11-26) */
  idle: number;
};

const smooth = (x: number) => x * x * (3 - 2 * x);
// The integral of smoothstep (0 → 1/2): the distance covered while the speed eases
const smoothArea = (x: number) => x * x * x - (x * x * x * x) / 2;

/** Turns covered `t` s into an ease from speed `w` to `idle` (smoothstep over `ease` s), then at `idle` */
function eased(t: number, w: number, idle: number, ease: number) {
  if (ease <= 0) return idle * t;
  const x = t / ease;
  if (x < 1) return w * t + (idle - w) * ease * smoothArea(x);
  return (w + (idle - w) / 2) * ease + idle * (t - ease);
}
const easedSpeed = (t: number, w: number, idle: number, ease: number) => (ease <= 0 || t >= ease ? idle : w + (idle - w) * smooth(t / ease));

/**
 * To come to rest facing front: from `at` turns at speed `w`, the ease (covering w × ease / 2
 * while slowing) stretches just enough to end on the next whole turn
 */
function easeFor(at: number, w: number, idle: number, ease: number) {
  if (idle > 0 || w <= 0) return ease;
  const stop = Math.ceil(at + (w * ease) / 2 - 1e-9);
  return (2 * (stop - at)) / w;
}

/** Seconds after take-off when the flight's turns are done: from then on it is still (or loops) */
export function spinDoneAt(settle: number, sp: Spin) {
  const n = Math.max(0, Math.round(sp.turns));
  return sp.pace === 'loader' && n > 0 ? n * Math.max(0.05, sp.turnTime) : Math.max(0.01, settle);
}

/**
 * How many turns the gem has made `t` seconds after take-off, the gem settling at `settle`
 * seconds. At the loader's pace, each turn is a loop of the loader: from rest, through the
 * render's own easing, to rest facing front, `turnTime` seconds a turn. Fitted to the flight,
 * its speed rises smoothly from rest, holds, and slows smoothly so that it has made exactly
 * `turns` whole turns, facing front, as it settles. Either way it then stays still (or, with a
 * loop, it slows only to the loop's speed, or eases into it from rest, and keeps that).
 */
export function spinAt(t: number, settle: number, sp: Spin) {
  if (t <= 0) return 0;
  const T = Math.max(0.01, settle);
  const n = Math.max(0, Math.round(sp.turns));
  const idle = Math.max(0, sp.idle);
  let up = Math.max(0, sp.spinUp);
  let down = Math.max(0, sp.slowDown);
  if (sp.pace === 'loader' && n > 0) {
    const D = Math.max(0.05, sp.turnTime);
    const u = t / D;
    if (u < n) {
      const k = Math.floor(u);
      return k + renderAngle(u - k);
    }
    // Done, at rest facing front: still, or easing into the loop from rest
    return idle === 0 ? n : n + eased(t - n * D, 0, idle, Math.max(0.3, up));
  }
  if (n === 0) {
    // No turn in flight: still until it settles, then (with a loop) easing into it
    return t <= T || idle === 0 ? 0 : eased(t - T, 0, idle, Math.max(0.3, up));
  }
  if (up + down > T) {
    // Both have to fit in the flight
    const k = T / (up + down);
    up *= k;
    down *= k;
  }
  // The speed that covers the whole turns in the time there is
  const cruise = Math.max(0, n - (idle * down) / 2) / (T - up / 2 - down / 2);
  if (t < up) return cruise * up * smoothArea(t / up);
  const spun = (cruise * up) / 2;
  if (t < T - down) return spun + cruise * (t - up);
  if (t < T) return spun + cruise * (T - down - up) + eased(t - (T - down), cruise, idle, down);
  return n + idle * (t - T);
}

/** The speed (turns per second) at `t` */
export function speedAt(t: number, settle: number, sp: Spin) {
  const h = 1e-4;
  return (spinAt(t + h, settle, sp) - spinAt(Math.max(0, t - h), settle, sp)) / (t > h ? 2 * h : t + h);
}

/**
 * Once the timeline has ended, the gem goes on in real time (the loop, if there is one).
 * `elapsed` is where the timeline ended (seconds after take-off); the returned step takes the
 * seconds since then and the dials as they are now, and gives the turns. It carries on exactly
 * as spinAt has it; if the dials change, it eases from where it is and how fast it is going to
 * the new loop, or to rest facing front, so tuning it live never makes the gem jump.
 */
export function spinOn(elapsed: number, settle: number, sp: Spin) {
  let key = JSON.stringify(sp);
  let seg: { at: number; turns: number; w: number; idle: number; ease: number } | null = null;
  const turns = (s: number) => (seg ? seg.turns + eased(s - seg.at, seg.w, seg.idle, seg.ease) : spinAt(elapsed + s, settle, sp));
  const speed = (s: number) => (seg ? easedSpeed(s - seg.at, seg.w, seg.idle, seg.ease) : speedAt(elapsed + s, settle, sp));
  return (s: number, now: Spin) => {
    const k = JSON.stringify(now);
    if (k !== key) {
      key = k;
      const at = turns(s);
      const w = Math.max(0, speed(s));
      const idle = Math.max(0, now.idle);
      seg = { at: s, turns: at, w, idle, ease: easeFor(at, w, idle, Math.max(0.3, now.slowDown, now.spinUp)) };
    }
    return turns(s);
  };
}
