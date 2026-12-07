import { cubicBezier, motionValue } from 'motion/react';

/**
 * The skeleton's timing (Vineel, 2026-12-06, after his "Skeleton Screen Loop" render): the bones fade in one by one in
 * reading order (top to bottom, left to right), hold, then all fade out together and cascade in again, for as long as
 * the page loads. Measured from the render (1206 × 2622, 30 fps, 2.07 s a loop): each block fades in over about 0.3 s,
 * the next one starting 70 ms or so later, the whole screen in by 1.2 s; it holds about half a second, then every block
 * fades out together in 0.3 s and the cascade starts again.
 *
 * Here one pass is the intro's Skeleton · Loop clip (0 → 1); held passes count on past 1 (1 → 2 is the second pass, and
 * so on). The first pass starts with nothing on screen, so it goes straight into the cascade; every later pass starts
 * by fading the whole skeleton out. A pass ends with every bone showing, so the skeleton always hands over to the page
 * whole.
 */

export type BoneTiming = {
  /** Seconds between one bone starting and the next */
  stagger: number;
  /** Each bone's fade in: seconds, and its curve */
  fadeIn: number;
  ease: [number, number, number, number];
  /** Seconds the whole skeleton takes to fade out between passes */
  between: number;
  /** Repeat the cascade while loading (off: one cascade, then the bones hold until the page enters) */
  loop: boolean;
};

/** A beat of nothing between a pass's fade out and its cascade, so the two read as separate moves */
export const GAP = 0.05;
/** The cascade always leaves at least this long with every bone showing before the pass ends (s) */
export const MIN_HOLD = 0.2;

const curves = new Map<string, (t: number) => number>();
function curve(ease: BoneTiming['ease']) {
  const k = ease.join(',');
  let f = curves.get(k);
  if (!f) {
    f = cubicBezier(...ease);
    curves.set(k, f);
  }
  return f;
}
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * The gap between bones, squeezed if need be so the whole cascade fits in a pass (with its fade out first and a short
 * hold after): a long stagger or a short Loop clip never cuts the last bones off
 */
export function effectiveStagger(n: number, period: number, t: BoneTiming) {
  if (n <= 1) return 0;
  const room = period - (t.between + GAP) - t.fadeIn - MIN_HOLD;
  return Math.max(0, Math.min(t.stagger, room / (n - 1)));
}

/** Where the pass is: which pass (0 = the first) and seconds into it */
export function passAt(v: number, period: number) {
  if (v <= 1) return { pass: 0, time: Math.max(0, v) * period };
  const pass = Math.ceil(v) - 1;
  return { pass, time: (v - pass) * period };
}

/**
 * Bone i of n's opacity at loop value v (the Skeleton · Loop clip, past 1 while held), in a pass `period` seconds long
 */
export function boneOpacity(v: number, i: number, n: number, period: number, t: BoneTiming) {
  if (v <= 0) return 0;
  const { pass, time } = passAt(v, period);
  if (pass > 0 && !t.loop) return 1;
  const lead = pass === 0 ? 0 : t.between + GAP;
  if (time < lead) {
    // Every bone fades out together (as the render does), quickly at first: an exit eases out
    if (t.between <= 0 || time >= t.between) return 0;
    return 1 - curve(t.ease)(time / t.between);
  }
  const start = lead + i * effectiveStagger(n, period, t);
  if (t.fadeIn <= 0) return time >= start ? 1 : 0;
  return curve(t.ease)(clamp01((time - start) / t.fadeIn));
}

/**
 * Whether the skeleton shows on this play of the intro (Boot.tsx): yes while the page loads, no when it loaded before
 * the skeleton was due (the page then enters straight away), with reduced motion, or on Replay entry
 */
export const skeletonOn = motionValue(0);
