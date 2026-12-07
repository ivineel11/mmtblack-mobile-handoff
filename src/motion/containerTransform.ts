/**
 * Container transform (Material's pattern) for the Benefits list: a list row grows into its details card and
 * shrinks back into the row, as one white surface (BenefitDetails.tsx). The desktop does the same with its benefit
 * tiles (desktop-landing/src/motion/containerTransform.ts); on the phone the surface grows straight up and down, no arc,
 * its sides coming in from the row's 328 to the carousel card's 294 (2026-12-04, Figma 3282:33359).
 *
 * One number drives everything: progress, 0 = the row, 1 = the card. A spring from the DialKit panel moves it, so a
 * close mid-way turns it round from where it is, with its speed. Per frame the surface takes the in-between box and
 * corner radii; the row's content and the card's content ride inside it, pinned to its top, and cross-fade.
 *
 * All boxes are in the page's content px (Figma px at 360; the page zooms on wider phones, layout.ts).
 */
export type Rect = { x: number; y: number; w: number; h: number };
/** Corner radii: top left, top right, bottom right, bottom left */
export type Corners = [number, number, number, number];

export type Morph = {
  /** The row */
  from: Rect;
  /** The card, where it rests (or where a drag has taken it) */
  to: Rect;
  /** The row's corners: the list's 16 on the first row's top and the last row's bottom, square between */
  fromRadius: Corners;
  toRadius: number;
  /** The row's and the card's content at their own layout widths (each is scaled to the surface's width) */
  rowWidth: number;
  cardWidth: number;
};

export type Fades = {
  /** Progress by which the row's content has faded out */
  rowOut: number;
  /** Progress over which the card's content fades in */
  cardFrom: number;
  cardTo: number;
  /** The picture starts this much larger and settles to its own size as the card opens (1 = no zoom) */
  zoom: number;
};

export type MorphFrame = {
  rect: Rect;
  radius: Corners;
  /** 0 → 1: the card's shadow and the scrim */
  lift: number;
  rowOpacity: number;
  rowScale: number;
  cardOpacity: number;
  cardScale: number;
  pictureScale: number;
};

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ramp = (v: number, from: number, to: number) => (to <= from ? (v >= to ? 1 : 0) : clamp01((v - from) / (to - from)));

export const mixRect = (a: Rect, b: Rect, t: number): Rect => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  w: Math.max(0, lerp(a.w, b.w, t)),
  h: Math.max(0, lerp(a.h, b.h, t)),
});

/**
 * The surface at a progress. The box follows the raw progress, so a spring with a little bounce carries the card a
 * touch past its place and back, like a real surface; fades and radii use it clamped to 0…1. Exactly the two boxes
 * at the ends, so the card rests on whole px with sharp text.
 */
export function morphFrame(p: number, m: Morph, f: Fades): MorphFrame {
  const q = clamp01(p);
  const rect = p === 0 ? { ...m.from } : p === 1 ? { ...m.to } : mixRect(m.from, m.to, p);
  return {
    rect,
    radius: m.fromRadius.map((r) => lerp(r, m.toRadius, q)) as Corners,
    lift: q,
    rowOpacity: 1 - ramp(q, 0, f.rowOut),
    rowScale: rect.w / m.rowWidth,
    cardOpacity: ramp(q, f.cardFrom, f.cardTo),
    cardScale: rect.w / m.cardWidth,
    pictureScale: lerp(f.zoom, 1, q),
  };
}

/**
 * Where the card rests: as wide as the list (Figma 328 at 360), lined up with it, and centred on the screen (Figma
 * 3054:2159: 572 tall at y 114 in 800). On a screen too short for it, it stays clear of the status bar and the
 * home indicator and scales down to fit.
 */
export function placeCard(
  size: { w: number; h: number },
  screen: { w: number; h: number },
  column: { x: number; w: number },
  clear: { top: number; bottom: number },
): Rect {
  const room = Math.max(0, screen.h - clear.top - clear.bottom);
  const fit = Math.min(1, room / size.h, column.w / size.w) || 1;
  const w = size.w * fit;
  const h = size.h * fit;
  const centred = Math.round((screen.h - h) / 2);
  const y = Math.min(Math.max(centred, clear.top), Math.max(clear.top, screen.h - clear.bottom - h));
  return { x: Math.round(column.x + (column.w - w) / 2), y, w, h };
}

/** Dragging up, past where the card rests: it gives a little and resists more the further it goes (a rubber band) */
export function rubberBand(dy: number, limit = 160) {
  if (dy >= 0) return dy;
  const x = -dy;
  return -(1 - 1 / ((x * 0.55) / limit + 1)) * limit;
}

/**
 * The card being dragged: it follows the finger down, shrinking a little around its centre as it goes (Drag to close ·
 * Shrink), and only gives a little going up. Returns the box and its scale.
 */
export function draggedRect(to: Rect, dy: number, shrink: number, over: number): { rect: Rect; scale: number } {
  if (dy === 0) return { rect: to, scale: 1 };
  const y = rubberBand(dy);
  const scale = 1 - shrink * clamp01(Math.max(0, y) / Math.max(1, over));
  const w = to.w * scale;
  const h = to.h * scale;
  return { rect: { x: to.x + (to.w - w) / 2, y: to.y + y + (to.h - h) / 2, w, h }, scale };
}

/** A drag lets go: close once it has gone far enough down, or on a quick flick down; otherwise it springs back. Pulled
 *  far but flicked back up as it lets go, it stays open (the finger changed its mind). Velocity: px a second, down + */
export function dragCloses(dy: number, velocity: number, distance: number, flick: number) {
  if (dy <= 0) return false;
  return velocity >= flick || (dy >= distance && velocity > -flick);
}

// ── Drawn once, revealed through a window (2026-11-29) ───────────────────────────────────
// Resizing the white surface every frame made the browser lay the card out and repaint it, picture and all, on every
// frame (Safari's main thread). Instead the card is laid out once, at its own size, and every frame only moves and
// scales it (transform) and moves the edges of a window over it (clip-path): the in-between box from morphFrame. Both
// can run in the browser's animation engine, so the whole open or close is handed over as keyframes (sampleTransition)
// and a busy moment on the main thread can't stall it.

/** A frame of the reveal: where the surface sits and how much of it the window shows */
export type Reveal = {
  /** The surface's top left and scale (content px) */
  x: number;
  y: number;
  scale: number;
  /** The window, in the surface's own px: cut off this much at the left, right and bottom, with these corners */
  left: number;
  right: number;
  bottom: number;
  radius: Corners;
};

/**
 * The in-between box as a window over the surface, which sits on the box's top, so the faces stay pinned to the top as
 * the window grows down (as they did when the surface itself grew). `extra` is the white the surface carries under the
 * card, so a bouncy spring can still carry the window a touch past the card.
 *
 * By default the surface is as wide as the box, scaled to its width (the row and the card equally wide). `place` puts it
 * somewhere else, for a card narrower than its row (surfacePlace): the surface then barely scales and the window's
 * sides come in to the card's instead.
 */
export function revealFrame(rect: Rect, radius: Corners, surface: { w: number; h: number }, extra = 0, place?: { x: number; scale: number }): Reveal {
  const scale = place?.scale ?? (rect.w / surface.w || 1);
  const x = place?.x ?? rect.x;
  const left = Math.max(0, (rect.x - x) / scale);
  const right = Math.max(0, surface.w - (rect.x + rect.w - x) / scale);
  const bottom = Math.min(surface.h + extra, Math.max(0, surface.h + extra - rect.h / scale));
  return { x, y: rect.y, scale, left, right, bottom, radius: radius.map((r) => r / scale) as Corners };
}

/**
 * The surface's place when the card is narrower than its row (the benefit carousel's 294 wide cards from 328 wide rows):
 * the row's face laid out at its width at the surface's left, the card's `offset` in from it. It starts on the row (as
 * it looks, pressed) and ends with the card's face on the card, scaling only from the press (and a short screen's fit),
 * so neither face is stretched.
 */
export function surfacePlace(p: number, m: Morph, offset: number): { x: number; scale: number } {
  const s0 = m.from.w / m.rowWidth;
  const s1 = m.to.w / m.cardWidth;
  if (p === 0) return { x: m.from.x, scale: s0 };
  if (p === 1) return { x: m.to.x - offset * s1, scale: s1 };
  return { x: lerp(m.from.x, m.to.x - offset * s1, p), scale: lerp(s0, s1, p) };
}

const px = (v: number) => `${Math.round(v * 100) / 100}px`;
/** The window as CSS: clip-path inset() with rounded corners */
export const revealClip = (r: Reveal) => `inset(0px ${px(r.right)} ${px(r.bottom)} ${px(r.left)} round ${r.radius.map(px).join(' ')})`;
/** The surface's place as CSS */
export const revealTransform = (r: Reveal) => `translate(${px(r.x)}, ${px(r.y)}) scale(${Math.round(r.scale * 10000) / 10000})`;

/** The card's shadow comes up as the surface settles on the card (it belongs to the card's own outline) */
export const shadowOpacity = (p: number, from = 0.85) => ramp(clamp01(p), from, 1);

export type Timing =
  | { type: 'spring'; visualDuration?: number; bounce?: number; stiffness?: number; damping?: number; mass?: number }
  | { type: 'easing'; duration: number; ease: [number, number, number, number] };

/**
 * A transition from `from` to `to` as evenly spaced samples (every `step` ms), for keyframes the browser plays on its
 * own. A spring starts with `velocity` (units a second), so a close mid-way turns round with the surface's speed.
 * `settled(value, velocity)` may end it early, landing exactly on `to` (a spring's last fraction of a pixel takes a
 * long while and shows nothing).
 */
export function sampleTransition(
  t: Timing,
  from: number,
  to: number,
  o: { velocity?: number; step?: number; settled?: (value: number, velocity: number) => boolean; maxMs?: number; spring: SpringFactory; bezier: BezierFactory },
): { values: number[]; step: number } {
  const step = o.step ?? 1000 / 120;
  const max = o.maxMs ?? 4000;
  const values: number[] = [from];
  if (from === to) return { values, step };
  if (t.type === 'easing') {
    const e = o.bezier(...t.ease);
    const n = Math.max(1, Math.ceil((t.duration * 1000) / step));
    for (let i = 1; i <= n; i++) values.push(from + (to - from) * e(Math.min(1, i / n)));
    values[values.length - 1] = to;
    return { values, step };
  }
  const physics = t.stiffness !== undefined || t.damping !== undefined || t.mass !== undefined;
  const g = o.spring({
    keyframes: [from, to],
    velocity: o.velocity ?? 0,
    ...(physics ? { stiffness: t.stiffness ?? 400, damping: t.damping ?? 17, mass: t.mass ?? 1 } : { visualDuration: t.visualDuration ?? 0.3, bounce: t.bounce ?? 0 }),
  });
  for (let ms = step; ms <= max; ms += step) {
    const { value, done } = g.next(ms);
    const v = (value - values[values.length - 1]) / (step / 1000);
    if (done || o.settled?.(value, v)) break;
    values.push(value);
  }
  values.push(to);
  return { values, step };
}

/** Motion's spring generator and cubic bezier (passed in, so this file stays plain maths for the unit tests) */
export type SpringFactory = (o: Record<string, unknown>) => { next: (ms: number) => { value: number; done: boolean } };
export type BezierFactory = (a: number, b: number, c: number, d: number) => (t: number) => number;

/** Where samples are at a time (ms since they began) and how fast they move there (units a second) */
export function sampleAt(values: number[], step: number, ms: number): { value: number; velocity: number } {
  if (values.length < 2) return { value: values[0] ?? 0, velocity: 0 };
  const i = Math.max(0, ms / step);
  const i0 = Math.min(values.length - 2, Math.floor(i));
  const f = Math.min(1, i - i0);
  const a = values[i0];
  const b = values[i0 + 1];
  return { value: i >= values.length - 1 ? values[values.length - 1] : a + (b - a) * f, velocity: i >= values.length - 1 ? 0 : (b - a) / (step / 1000) };
}
