// Written by scripts/make-tier-icons.mjs from Platinum’s tokens in styles/global.css; run it again after changing them.
// Platinum’s icon copies (every Platinum option), by the icon the page names (src/icons.ts), written out in full so the
// single-file preview (scripts/inline-preview.mjs) can inline them.
export const PLATINUM_ICONS = {
  light: {
    '/assets/icons/chev-18-gold.svg': '/assets/icons/chev-18-gold-platinum.svg',
    '/assets/icons/chev-20-gold.svg': '/assets/icons/chev-20-gold-platinum.svg',
    '/assets/icons/savings-24.svg': '/assets/icons/savings-24-platinum.svg',
  },
  dark: {
    '/assets/icons/chev-18-gold.svg': '/assets/icons/chev-18-gold-platinum-dark.svg',
    '/assets/icons/chev-20-gold.svg': '/assets/icons/chev-20-gold-platinum-dark.svg',
    '/assets/icons/savings-24.svg': '/assets/icons/savings-24-platinum-dark.svg',
    '/assets/icons/back.svg': '/assets/icons/back-platinum-dark.svg',
    '/assets/icons/calendar-20.svg': '/assets/icons/calendar-20-platinum-dark.svg',
    '/assets/icons/chev-20.svg': '/assets/icons/chev-20-platinum-dark.svg',
  },
} as const satisfies Record<string, Record<string, string>>;
