// Writes Platinum's icon copies (public/assets/icons/<icon>-platinum[-dark].svg) and their map (src/tierIcons.ts). Each
// copy is the light icon with its colours swapped for Platinum's tokens in src/styles/global.css (every Platinum
// option shares them), so after changing a Platinum colour there, run `node scripts/make-tier-icons.mjs`.
// Gold uses the page's own icons (light) and their dark copies (src/icons.ts), so it needs none.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const css = readFileSync(`${root}src/styles/global.css`, 'utf8');

const THEMES = ['light', 'dark'];

// The icons drawn in the gold accent: each light colour and the token that replaces it. The benefit rows' icons are
// Figma's gold renders (pictures, 2026-12-04), the same in every tier (Vineel), so they have no copies.
const ACCENT = {
  icons: ['chev-18-gold', 'chev-20-gold', 'savings-24'],
  colours: { '#8C6420': 'link', '#C17E0C': 'icon-gold', '#FFF9EF': 'cream-tile' },
};
// The grey icons are neutral in light, but their dark copies are warm greys: Platinum's dark page is cool graphite
const NEUTRAL_DARK = {
  back: { '#757575': 'text-secondary' },
  'calendar-20': { '#757575': 'text-muted' },
  'chev-20': { '#757575': 'text-muted' },
};

/** The declarations of the block whose selector is exactly `selector` */
function block(selector) {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) return '';
  return css.slice(start, css.indexOf('}', start));
}

/** A token's value for Platinum in a theme: Platinum's block, then the theme's, then :root */
function token(theme, name) {
  const blocks = [block(`:root[data-theme='${theme}'][data-tier^='platinum']`), theme === 'dark' ? block(":root[data-theme='dark']") : '', block(':root')];
  for (const b of blocks) {
    const m = b.match(new RegExp(`--${name}: (#[0-9a-f]{6});`));
    if (m) return m[1].toUpperCase();
  }
  throw new Error(`no --${name} for Platinum ${theme}`);
}

const icon = (name) => `/assets/icons/${name}.svg`;
const copyName = (name, theme) => `${name}-platinum${theme === 'dark' ? '-dark' : ''}`;

const map = {};
for (const theme of THEMES) {
  map[theme] = {};
  const jobs = ACCENT.icons.map((name) => [name, ACCENT.colours]);
  if (theme === 'dark') jobs.push(...Object.entries(NEUTRAL_DARK));
  for (const [name, colours] of jobs) {
    let svg = readFileSync(`${root}public${icon(name)}`, 'utf8');
    for (const [from, tokenName] of Object.entries(colours)) svg = svg.replaceAll(from, token(theme, tokenName));
    const out = copyName(name, theme);
    writeFileSync(`${root}public${icon(out)}`, svg);
    map[theme][icon(name)] = icon(out);
  }
}

const lines = [
  '// Written by scripts/make-tier-icons.mjs from Platinum’s tokens in styles/global.css; run it again after changing them.',
  '// Platinum’s icon copies (every Platinum option), by the icon the page names (src/icons.ts), written out in full so the',
  '// single-file preview (scripts/inline-preview.mjs) can inline them.',
  'export const PLATINUM_ICONS = {',
  ...THEMES.flatMap((theme) => [`  ${theme}: {`, ...Object.entries(map[theme]).map(([from, to]) => `    '${from}': '${to}',`), '  },']),
  '} as const satisfies Record<string, Record<string, string>>;',
  '',
];
writeFileSync(`${root}src/tierIcons.ts`, lines.join('\n'));
console.log(`${ACCENT.icons.length * 2 + Object.keys(NEUTRAL_DARK).length} icons`);
