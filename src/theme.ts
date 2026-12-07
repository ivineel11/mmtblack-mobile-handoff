import { useSyncExternalStore } from 'react';
import { currentTier, subscribeTier, TIER_EDGE, type Tier } from './tier';

/**
 * Light or dark (Vineel, 2026-11-29: "Onyx & champagne", following the phone). The page's colours are tokens in
 * styles/global.css; `<html data-theme="dark">` switches them. Auto follows the phone's own setting and changes with
 * it; Light and Dark force one (Preview · Theme, or ?theme=light / ?theme=dark).
 *
 * index.html sets the attribute before the first paint, so a phone in dark mode never flashes the light page; this
 * module keeps it in step afterwards (the phone switching, the Theme dial).
 */
export type Theme = 'light' | 'dark';
export type ThemeChoice = 'auto' | Theme;
export const THEME_CHOICES = ['auto', 'light', 'dark'] as const;

const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * What Safari tints its status bar with (a Safari tab): each theme's backdrop at its top edge. Light: the Liquid sheen's
 * ground (Backdrop · Liquid sheen · Ground), its most common colour along the top edge as it moves (sampled over 12 s at
 * 390 px; the Satin fold's was #fdfcf7). Dark: the golden arc's at Vineel's Picture position (its right edge, still), measured on a 393 px 3x screen.
 */
export const TOP_EDGE: Record<Theme, string> = { light: '#fbf5e9', dark: '#0e0e0d' };

/** The status bar tint for a theme under a tier theme (tier.ts): the tier's wash, or the live backdrop's edge */
export const topEdge = (theme: Theme, tier: Tier) => (tier === 'live' ? TOP_EDGE[theme] : TIER_EDGE[tier][theme]);

const isChoice = (v: unknown): v is ThemeChoice => THEME_CHOICES.includes(v as ThemeChoice);

/** ?theme=, then the build's VITE_THEME (the shared preview defaults to dark), then Auto */
export function defaultChoice(search = typeof location === 'undefined' ? '' : location.search, env = import.meta.env.VITE_THEME): ThemeChoice {
  const param = new URLSearchParams(search).get('theme');
  if (isChoice(param)) return param;
  if (isChoice(env)) return env;
  return 'auto';
}

/** The theme a choice comes to, given whether the phone is in dark mode */
export const resolveTheme = (choice: ThemeChoice, phoneDark: boolean): Theme => (choice === 'auto' ? (phoneDark ? 'dark' : 'light') : choice);

const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(DARK_QUERY) : null;
let choice: ThemeChoice = defaultChoice();
let current: Theme = resolveTheme(choice, mq?.matches ?? false);
const listeners = new Set<() => void>();

function apply() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = current;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', topEdge(current, currentTier()));
}

function update() {
  const next = resolveTheme(choice, mq?.matches ?? false);
  if (next === current && document.documentElement.dataset.theme === next) return;
  current = next;
  apply();
  listeners.forEach((l) => l());
}

apply();
mq?.addEventListener('change', update);
subscribeTier(apply);

/** Auto, Light or Dark (Preview · Theme) */
export function setThemeChoice(next: ThemeChoice) {
  if (next === choice) return;
  choice = next;
  update();
}

export const currentTheme = () => current;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The theme now showing; re-renders when it changes */
export const useTheme = () => useSyncExternalStore(subscribe, currentTheme, currentTheme);
