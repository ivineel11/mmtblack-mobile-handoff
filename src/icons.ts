import { useCallback } from 'react';
import { useTheme, type Theme } from './theme';
import { isPlatinum, useTier, type Tier } from './tier';
import { PLATINUM_ICONS } from './tierIcons';

/**
 * Each icon's dark-mode copy (public/assets/icons/*-dark.svg): the same drawing with the dark palette's colours
 * (global.css) — warm greys for #757575, champagne for the gold chevrons, a lighter gold for the savings icon, the
 * lifted teal for the ticks, ivory for the status bar. The close button's icon, the myCash coin, the gem and the benefit
 * rows' gold renders (Figma 3282:33393, 2026-12-04: transparent, at home on either card) stay as they are. Written out
 * in full so the single-file preview (scripts/inline-preview.mjs) can inline them.
 */
export const DARK_ICONS: Record<string, string> = {
  '/assets/icons/back.svg': '/assets/icons/back-dark.svg',
  '/assets/icons/calendar-20.svg': '/assets/icons/calendar-20-dark.svg',
  '/assets/icons/chev-20.svg': '/assets/icons/chev-20-dark.svg',
  '/assets/icons/chev-18-gold.svg': '/assets/icons/chev-18-gold-dark.svg',
  '/assets/icons/chev-20-gold.svg': '/assets/icons/chev-20-gold-dark.svg',
  '/assets/icons/savings-24.svg': '/assets/icons/savings-24-dark.svg',
  '/assets/icons/tick-24.svg': '/assets/icons/tick-24-dark.svg',
  '/assets/icons/tick-28.svg': '/assets/icons/tick-28-dark.svg',
  '/assets/icons/status-wifi.svg': '/assets/icons/status-wifi-dark.svg',
  '/assets/icons/status-cell.svg': '/assets/icons/status-cell-dark.svg',
  '/assets/icons/status-battery.svg': '/assets/icons/status-battery-dark.svg',
};

/**
 * The icon to draw in this theme and tier theme (tier.ts): Platinum's own copy (tierIcons.ts: the gold icons in its
 * accent, and in dark the grey ones in its cool greys), else the dark copy in dark mode, else the icon itself. Gold and
 * the live look draw the page's own icons.
 */
export function themedIcon(src: string, theme: Theme, tier: Tier = 'live') {
  const copies: Record<string, string> | undefined = isPlatinum(tier) ? PLATINUM_ICONS[theme] : undefined;
  return copies?.[src] || (theme === 'dark' && DARK_ICONS[src]) || src;
}

/** `icon(src)` for the theme and tier theme now showing; re-renders when either changes */
export function useIcon() {
  const theme = useTheme();
  const tier = useTier();
  return useCallback((src: string) => themedIcon(src, theme, tier), [theme, tier]);
}
