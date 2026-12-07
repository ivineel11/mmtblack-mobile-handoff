import { useSyncExternalStore } from 'react';

/**
 * How the 360 design fits a phone of any width (Vineel, 2026-11-25: "Grow fully with width").
 *
 * The page is laid out at Figma's 360 and drawn `k` times larger with CSS `zoom`, so type,
 * line heights, spacing, icons and radii all grow together and every phone shows Figma's
 * composition and line breaks. k = width / 360, capped at 440 (the widest phones, 122%).
 * Wider screens (foldables, tablets) keep the 440 look with the column centred.
 *
 * `rate` (DialKit · Preview · Grow with width) blends between that and Figma type with a
 * fluid width: 1 = grow fully, 0 = never grow (the layout simply gets wider), 0.5 = half way.
 * Narrower phones (320) always shrink to fit when rate is 1, so nothing reflows below 360.
 */
export const FRAME = 360;
export const MAX_WIDTH = 440;

export type Fit = {
  /** Screen width, css px */
  width: number;
  /** The zoom: content px → screen px */
  k: number;
  /** Width the page is laid out at, content px */
  layoutWidth: number;
  /** The page column: never wider than the 440 look */
  columnWidth: number;
};

export function fitFor(width: number, rate = 1): Fit {
  const w = Math.max(1, width);
  const r = Math.min(1, Math.max(0, rate));
  const round = (v: number) => Math.round(v * 10000) / 10000;
  // Rounded first, so the widths below times k fill the screen exactly
  const k = round(1 + r * (Math.min(w, MAX_WIDTH) / FRAME - 1));
  const layoutWidth = w / k;
  // The column stops at what a 440 screen shows: 440 / k content px
  const columnWidth = Math.min(layoutWidth, MAX_WIDTH / k);
  return { width: w, k, layoutWidth: round(layoutWidth), columnWidth: round(columnWidth) };
}

let current: Fit = fitFor(FRAME);
const listeners = new Set<() => void>();

/** Record the fit the screen now uses (App.tsx measures the screen). */
export function setFit(next: Fit) {
  if (next.k === current.k && next.layoutWidth === current.layoutWidth && next.columnWidth === current.columnWidth) return;
  current = next;
  for (const l of listeners) l();
}

/** The fit now, for code that runs outside React renders (per-frame sampling, measuring) */
export const currentFit = (): Fit => current;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function useFit(): Fit {
  return useSyncExternalStore(subscribe, currentFit);
}

/**
 * The phone screen's scroll container (App.tsx). The page scrolls inside it, on a real phone
 * (full screen) and in the desktop preview (a 360 x 800 device), so sticky headers, the app
 * bar and the reveals all work the same in both.
 */
export const scrollerRef: { current: HTMLElement | null } = { current: null };

/** Scroll position in content px (screen px ÷ k) */
export const contentScroll = () => (scrollerRef.current?.scrollTop ?? 0) / current.k;
