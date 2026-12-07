/**
 * The benefit carousel (Figma 3282:33359 "Benefit Details Interaction", 2026-12-04): every benefit's details card in one
 * row, in the list's order, swiped sideways (BenefitDetails.tsx). Plain maths, so the unit tests can check it.
 *
 * One number drives the row: the track's scroll `s` (content px). Each card has a snap point, the scroll that brings it
 * into place: centred (Figma "Benefit Details 2–5 in Focus": 33 from either edge), or against the 16 px margin at
 * either end, where the track can't scroll further (frames 1 and 6: the first card at 16, the last at 50). Between two
 * snap points the cards trade height: the one leaving shrinks from 572 to 472 as the one arriving grows, both keeping
 * their centre line (scroll-linked, so a swipe can be caught anywhere).
 */
import { clamp01 } from './containerTransform';

/** Figma at 360: cards 294 × 572 in focus, 472 tall beside it (50 in at the top and bottom), 16 apart, 16 from the edges */
export const CAROUSEL = { inset: 33, gap: 16, pad: 16, height: 572, short: 472 } as const;

export type Geometry = {
  /** The screen's width and each card's, content px */
  screen: number;
  card: number;
  /** Each card's left edge on the track */
  left: number[];
  /** The scroll that brings each card into place */
  snaps: number[];
  /** How far the track scrolls */
  max: number;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** The row on a screen `screen` wide: the card is as wide as the screen leaves (294 at 360), so 17 of each neighbour shows */
export function geometry(n: number, screen: number, c = CAROUSEL): Geometry {
  const card = screen - 2 * c.inset;
  const left = Array.from({ length: n }, (_, i) => c.pad + i * (card + c.gap));
  const max = Math.max(0, 2 * c.pad + n * card + (n - 1) * c.gap - screen);
  const snaps = left.map((l) => clamp(l + card / 2 - screen / 2, 0, max));
  return { screen, card, left, snaps, max };
}

/** Where along the row the track is, in cards: 2.5 = half way from the third card's snap point to the fourth's */
export function position(s: number, snaps: number[]): number {
  const last = snaps.length - 1;
  if (last < 1 || s <= snaps[0]) return 0;
  for (let i = 0; i < last; i++) {
    if (s <= snaps[i + 1]) return i + (s - snaps[i]) / Math.max(1e-6, snaps[i + 1] - snaps[i]);
  }
  return last;
}

/** The card a scroll is nearest to (by snap point) */
export const nearest = (s: number, snaps: number[]) => snaps.reduce((best, v, i) => (Math.abs(v - s) < Math.abs(snaps[best] - s) ? i : best), 0);

/** How far card `i` is from being the one in focus: 0 in focus (572 tall), 1 beside it or further (472) */
export const shortness = (f: number, i: number) => clamp01(Math.abs(f - i));

/**
 * Pulling past either end: the track gives a little, less the further it goes (a rubber band), never more than `limit`
 */
export function edgeBand(s: number, max: number, limit: number) {
  const band = (x: number) => (1 - 1 / ((x * 0.55) / limit + 1)) * limit;
  if (s < 0) return -band(-s);
  if (s > max) return max + band(s - max);
  return s;
}

/**
 * Where a flick would come to rest (Apple's projection, "Designing Fluid Interfaces"): `velocity` px a second, decaying by
 * `rate` each ms (0.998 is a scroll view's normal deceleration)
 */
export const project = (velocity: number, rate = 0.998) => ((velocity / 1000) * rate) / (1 - rate);

/**
 * The card a swipe lands on: the snap point nearest where the flick would come to rest, at most `step` cards from the one
 * the finger started on. `velocity` is the track's own (px a second; positive scrolls towards the later cards).
 */
export function swipeTarget(s: number, velocity: number, snaps: number[], from: number, step = 1, rate = 0.998) {
  const to = nearest(s + project(velocity, rate), snaps);
  return clamp(to, Math.max(0, from - step), Math.min(snaps.length - 1, from + step));
}

/** A card at shortness `k`: how far its top and bottom come in, and the picture's scale about its frame's centre */
export type CardFrame = { inset: number; picture: number };

/**
 * A card's frame at shortness `k`. Figma lays each card out as a column (the picture, then the copy) and shortens it by
 * shortening the picture's frame, whose Fill re-fits the picture: a 304 wide picture covers the 270 wide frame by its
 * height in focus, and by its width once the frame is short enough (88.8% at 472). The card is laid out once, in focus;
 * the picture's frame is clipped `inset` at the top and bottom (its centre stays put) and the picture scaled about it.
 *
 * `picture`: the frame's width and height in focus, and the picture's own width and height (data: 304 × the frame's
 * height in focus at 360). A picture that sits in the middle of its frame instead (`short`, Holiday Gift Cards' stack of
 * cards) scales straight from 1 in focus to `short` beside it.
 */
export function cardFrame(k: number, picture: { frameW: number; frameH: number; w: number; h: number; short?: number }, c = CAROUSEL): CardFrame {
  const inset = ((c.height - c.short) / 2) * clamp01(k);
  if (picture.short !== undefined) return { inset, picture: 1 - (1 - picture.short) * clamp01(k) };
  const cover = (fh: number) => Math.max(picture.frameW / picture.w, fh / picture.h);
  return { inset, picture: cover(picture.frameH - 2 * inset) / cover(picture.frameH) };
}

/** Each card's delay as the side cards come in beside the one tapped: one step per card further from it */
export const sideDelay = (i: number, active: number, delay: number, step: number) => delay + (Math.abs(i - active) - 1) * step;
