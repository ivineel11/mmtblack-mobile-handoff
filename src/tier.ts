import { useSyncExternalStore } from 'react';
import type { Theme } from './theme';

/**
 * Tier themes (2026-11-30, for review; Trip.com's tier pages are the reference): a soft wash of the tier's colour at the
 * top of the page that fades into the page colour, with the tier line, links, icons, rails and chips recoloured to
 * match. Gold and Platinum, each in light and dark. Platinum has two options side by side: the coded grey wash, and
 * grainy pictures licensed from Magnific (Vineel, 2026-11-30). Layout and copy stay as they are.
 *
 * `<html data-tier>` switches the colour tokens (styles/global.css). Without it the page is the live look (Liquid sheen
 * in light, the golden arc in dark), which stays the default. ?tier=gold|platinum-grey|platinum-grainy or Tier theme ·
 * Tier picks one; index.html sets it before the first paint.
 */
export const TIERS = ['live', 'gold', 'platinum-grey', 'platinum-grainy'] as const;
export type Tier = (typeof TIERS)[number];
export type TierTheme = Exclude<Tier, 'live'>;

export const isTier = (v: unknown): v is Tier => TIERS.includes(v as Tier);
export const isPlatinum = (t: Tier): t is 'platinum-grey' | 'platinum-grainy' => t === 'platinum-grey' || t === 'platinum-grainy';

/**
 * The tier themes drawn with a picture instead of the coded wash: each theme's picture, [1x, 2x and up], as
 * TierBackdrop.module.css draws them through image-set (a test checks the two agree). Magnific, licensed on Vineel's
 * account (2026-11-30): light "Abstract luxury plain blur grey and black gradient" (Spotlight, Free, 17600990), dark
 * "Abstract black metallic background with smooth shiny light wave reflection and fine grain texture" (Metallic light
 * band, Premium, 428617770).
 */
export const TIER_PICTURES: Partial<Record<TierTheme, Record<Theme, readonly [string, string]>>> = {
  'platinum-grainy': {
    light: ['/assets/backdrop/light-spotlight-2000.webp', '/assets/backdrop/light-spotlight-3000.webp'],
    dark: ['/assets/backdrop/dark-metallic-band-1600.webp', '/assets/backdrop/dark-metallic-band-2000.webp'],
  },
};

/**
 * What Safari tints its status bar with under each tier theme: the backdrop's colour at the top edge (global.css
 * --top-edge in each tier block: the wash's --wash-top, or the picture's top edge; index.html has the same list for the
 * first paint)
 */
export const TIER_EDGE: Record<TierTheme, Record<Theme, string>> = {
  gold: { light: '#fbe2b5', dark: '#38250e' },
  'platinum-grey': { light: '#dfe3e8', dark: '#252a31' },
  'platinum-grainy': { light: '#d2d7de', dark: '#16191e' },
};

/** ?tier=, else the live look */
export function defaultTier(search = typeof location === 'undefined' ? '' : location.search): Tier {
  const param = new URLSearchParams(search).get('tier');
  return isTier(param) ? param : 'live';
}

let current: Tier = defaultTier();
const listeners = new Set<() => void>();

function apply() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (current === 'live') delete root.dataset.tier;
  else root.dataset.tier = current;
}

apply();

/** Tier theme · Tier */
export function setTier(next: Tier) {
  if (next === current) return;
  current = next;
  apply();
  listeners.forEach((l) => l());
}

export const currentTier = () => current;

export const subscribeTier = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** The tier theme now showing; re-renders when it changes */
export const useTier = () => useSyncExternalStore(subscribeTier, currentTier, currentTier);
