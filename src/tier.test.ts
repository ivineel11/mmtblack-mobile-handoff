import { describe, expect, it } from 'vitest';
import html from '../index.html?raw';
import css from './styles/global.css?raw';
import tuning from './motion/tuning.tsx?raw';
import { defaultTier, TIER_EDGE, TIER_PICTURES, TIERS, type TierTheme } from './tier';
import { topEdge, TOP_EDGE, type Theme } from './theme';
import { DARK_ICONS, themedIcon } from './icons';
import { PLATINUM_ICONS } from './tierIcons';
import { BEAM, GEM_FILES, GEM_TILE, GEM_TILE_WHITE, GEM_TURN } from './motion/gemLoop';
import inline from '../scripts/inline-preview.mjs?raw';
import { benefits, earnings } from './data/landing';
import { glowBox, pictureVeil, WASH_FRAME, WASH_STOPS, washLayers, type WashParams } from './backdrop/tierWash';
import pictureCss from './backdrop/TierBackdrop.module.css?raw';

const THEMES: Theme[] = ['light', 'dark'];
const TIER_THEMES = TIERS.filter((t): t is TierTheme => t !== 'live');
const PLATINUM = ['platinum-grey', 'platinum-grainy'] as const;
// The tier themes drawn with the coded wash, and with a picture (Platinum grainy)
const WASHED = TIER_THEMES.filter((t) => !TIER_PICTURES[t]);

// Every icon on disk by its path on the page, and the other pictures' paths
const svgs = Object.fromEntries(
  Object.entries(import.meta.glob('../public/assets/icons/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>).map(([f, text]) => [
    f.replace('../public', ''),
    text,
  ]),
);
const files = Object.keys(import.meta.glob(['../public/assets/icons/*.webp', '../public/gem/*.webp', '../public/assets/backdrop/*.webp', '../public/assets/logo/*'])).map((f) => f.replace('../public', ''));

// A token's value under a tier theme, as the cascade gives it: the tier's own block, Platinum's shared block, the
// theme's block, then :root
const block = (selector: string) => {
  const start = css.indexOf(`${selector} {`);
  return start < 0 ? '' : css.slice(start, css.indexOf('}', start));
};
function token(tier: TierTheme, theme: Theme, name: string) {
  const blocks = [
    block(`:root[data-theme='${theme}'][data-tier='${tier}']`),
    tier.startsWith('platinum') ? block(`:root[data-theme='${theme}'][data-tier^='platinum']`) : '',
    theme === 'dark' ? block(":root[data-theme='dark']") : '',
    block(':root'),
  ];
  for (const b of blocks) {
    const m = b.match(new RegExp(`--${name}: #([0-9a-f]{6}|[0-9a-f]{3});`));
    if (m) return `#${m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1]}`;
  }
  throw new Error(`no --${name} for ${tier} ${theme}`);
}
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('tier themes', () => {
  it('follows ?tier=, and is the live look without it', () => {
    expect(defaultTier('')).toBe('live');
    expect(defaultTier('?tier=gold')).toBe('gold');
    expect(defaultTier('?tier=platinum-grey&theme=dark')).toBe('platinum-grey');
    expect(defaultTier('?tier=platinum-grainy')).toBe('platinum-grainy');
    expect(defaultTier('?tier=silver')).toBe('live');
  });

  it('starts the Tier theme panel on the live look, under its own saved-settings id', () => {
    const panel = tuning.slice(tuning.indexOf("'Tier theme',"), tuning.indexOf("persist('tier-theme')"));
    expect(panel).toContain('default: defaultTier(),');
    expect(panel).toContain("{ value: 'live', label: 'Live look' }");
    expect(tuning).toContain("tier: pick(tt.Tier, TIERS, 'live')");
  });

  it('tints Safari’s status bar with each backdrop’s top edge (index.html, tier.ts and global.css agree)', () => {
    for (const tier of TIER_THEMES) {
      for (const theme of THEMES) {
        expect(token(tier, theme, 'top-edge'), `${tier} ${theme}`).toBe(TIER_EDGE[tier][theme]);
        if (!TIER_PICTURES[tier]) expect(token(tier, theme, 'wash-top'), `${tier} ${theme}`).toBe(TIER_EDGE[tier][theme]);
        expect(topEdge(theme, tier)).toBe(TIER_EDGE[tier][theme]);
      }
      expect(html).toContain(`'${tier}': ['${TIER_EDGE[tier].light}', '${TIER_EDGE[tier].dark}']`.replace("'gold'", 'gold'));
    }
    expect(topEdge('light', 'live')).toBe(TOP_EDGE.light);
    expect(topEdge('dark', 'live')).toBe(TOP_EDGE.dark);
  });

  it('keeps the text on each wash readable, light and dark (WCAG AA, 4.5:1)', () => {
    // The name, the tier line and the validity sit on the wash, over the glow behind the gem. (Over Platinum grainy's
    // pictures they were measured instead: see the Grainy · dark dials in tuning.tsx.)
    for (const tier of WASHED) {
      for (const theme of THEMES) {
        for (const text of ['ink-strong', 'tier-ink', 'text-secondary']) {
          for (const ground of ['wash-top', 'wash-glow']) {
            expect(contrast(token(tier, theme, text), token(tier, theme, ground)), `${tier} ${theme}: ${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    }
  });

  it('keeps the links and the cards’ text readable (WCAG AA, 4.5:1)', () => {
    for (const tier of TIER_THEMES) {
      for (const text of ['ink', 'ink-strong', 'text-secondary', 'text-muted', 'link', 'tier-ink']) {
        expect(contrast(token(tier, 'light', text), token(tier, 'light', 'surface')), `${tier} light: ${text} on surface`).toBeGreaterThanOrEqual(4.5);
        for (const ground of ['surface', 'page']) {
          expect(contrast(token(tier, 'dark', text), token(tier, 'dark', ground)), `${tier} dark: ${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('lifts Platinum’s dark cards a step off its page, as dark mode’s are', () => {
    for (const tier of PLATINUM) {
      expect(luminance(token(tier, 'dark', 'surface'))).toBeGreaterThan(luminance(token(tier, 'dark', 'page')));
      expect(luminance(token(tier, 'dark', 'cream-tile'))).toBeGreaterThan(luminance(token(tier, 'dark', 'surface')));
    }
  });
});

describe('tier wash', () => {
  const wash: WashParams = { strength: 100, from: 30, to: 90, glow: { strength: 100, x: 50, y: 88, width: 240, height: 180 } };
  // A gradient's arguments, split at its own commas (not those inside color-mix())
  const stops = (layer: string) => {
    const out = [''];
    let depth = 0;
    for (const ch of layer.slice(layer.indexOf('(') + 1, -1)) {
      depth += ch === '(' ? 1 : ch === ')' ? -1 : 0;
      if (ch === ',' && depth === 0) out.push('');
      else out[out.length - 1] += ch;
    }
    return out.map((s) => s.trim());
  };

  it('holds the tier’s colour to Fade from, then meets the page colour exactly at Fade to', () => {
    const fade = washLayers(wash).at(-1)!;
    expect(fade.startsWith('linear-gradient(to bottom, ')).toBe(true);
    const s = stops(fade).slice(1);
    expect(s[0]).toBe('var(--wash-top) 0%');
    expect(s[1]).toBe('var(--wash-top) 30%');
    expect(s.at(-1)).toBe('var(--page) 90%');
    expect(s).toHaveLength(WASH_STOPS + 2);
  });

  it('eases the fade, so it shows no edge where it starts or where it meets the page', () => {
    const s = stops(washLayers(wash).at(-1)!).slice(1);
    const pct = (stop: string) => Number(/ ([\d.]+)%, var\(--page\)/.exec(stop)?.[1] ?? (stop.startsWith('var(--wash-top)') ? 100 : 0));
    const mixes = s.map(pct);
    expect(mixes[WASH_STOPS / 2 + 1]).toBe(50); // halfway down the fade, half the colour
    expect(100 - mixes[2]).toBeLessThan(10 / 3); // flat as it leaves the tier's colour
    expect(mixes.at(-2)).toBeLessThan(10 / 3); // and flat as it arrives at the page
    for (let i = 1; i < mixes.length; i++) expect(mixes[i]).toBeLessThanOrEqual(mixes[i - 1]);
  });

  it('is the page colour all the way at Strength 0', () => {
    const layers = washLayers({ ...wash, strength: 0, glow: { ...wash.glow, strength: 0 } });
    expect(layers).toHaveLength(1);
    for (const stop of stops(layers[0]).slice(1)) expect(stop.startsWith('var(--page) ')).toBe(true);
  });

  it('keeps the glow behind the gem inside the wash, fading out to nothing', () => {
    const glow = washLayers(wash)[0];
    expect(glow.startsWith('radial-gradient(240px 180px at 50% 88px, var(--wash-glow) 0%')).toBe(true);
    expect(glow.endsWith('transparent 100%)')).toBe(true);
    // A tall glow is cut to end where the wash meets the page, never on the page below it
    const tall = glowBox({ ...wash, glow: { ...wash.glow, height: 600 } });
    expect(tall.y + tall.height).toBe((wash.to / 100) * WASH_FRAME);
  });
});

describe('tier icons', () => {
  // The drawn (SVG) icons in the gold accent; the benefit rows' gold renders are pictures, the same in every tier
  const accent = ['/assets/icons/chev-18-gold.svg', '/assets/icons/chev-20-gold.svg', ...[...benefits.items, ...earnings.items].map((i) => i.icon).filter((src) => src.endsWith('.svg'))];

  it('has a Platinum copy of every gold icon on the page, light and dark, on disk', () => {
    for (const theme of THEMES) {
      for (const src of accent) {
        const copy = (PLATINUM_ICONS[theme] as Record<string, string>)[src];
        expect(copy, `${theme} ${src}`).toBeDefined();
        expect(svgs[copy], copy).toBeDefined();
      }
    }
  });

  it('changes only the colours, to Platinum’s own tokens (the same in every Platinum option)', () => {
    const shape = (src: string) => svgs[src].replace(/#[0-9A-Fa-f]{6}/g, '#');
    const colours = (src: string) => [...new Set(svgs[src].match(/#[0-9A-Fa-f]{6}/g))].map((c) => c.toLowerCase()).sort();
    for (const tier of PLATINUM) {
      for (const theme of THEMES) {
        const allowed = ['link', 'icon-gold', 'cream-tile', 'text-muted', 'text-secondary'].map((n) => token(tier, theme, n));
        for (const [light, copy] of Object.entries(PLATINUM_ICONS[theme])) {
          expect(shape(copy), copy).toBe(shape(light));
          for (const c of colours(copy)) expect(allowed, `${tier} ${copy} ${c}`).toContain(c);
        }
      }
    }
  });

  it('draws Platinum’s copies, falling back to the dark copy and then the icon itself', () => {
    for (const tier of PLATINUM) {
      expect(themedIcon('/assets/icons/savings-24.svg', 'light', tier)).toBe('/assets/icons/savings-24-platinum.svg');
      expect(themedIcon('/assets/icons/savings-24.svg', 'dark', tier)).toBe('/assets/icons/savings-24-platinum-dark.svg');
    }
    expect(themedIcon('/assets/icons/back.svg', 'light', 'platinum-grey')).toBe('/assets/icons/back.svg');
    expect(themedIcon('/assets/icons/back.svg', 'dark', 'platinum-grainy')).toBe('/assets/icons/back-platinum-dark.svg');
    expect(themedIcon('/assets/icons/tick-24.svg', 'dark', 'platinum-grey')).toBe(DARK_ICONS['/assets/icons/tick-24.svg']);
    // Gold and the live look draw the page's own icons
    expect(themedIcon('/assets/icons/savings-24.svg', 'light', 'gold')).toBe('/assets/icons/savings-24.svg');
    expect(themedIcon('/assets/icons/savings-24.svg', 'dark', 'gold')).toBe('/assets/icons/savings-24-dark.svg');
    expect(themedIcon('/assets/icons/savings-24.svg', 'light')).toBe('/assets/icons/savings-24.svg');
    // The benefit rows' gold renders are the same in every tier and theme (Vineel, 2026-12-04)
    for (const b of benefits.items) {
      for (const tier of [...PLATINUM, 'gold'] as const) for (const theme of THEMES) expect(themedIcon(b.icon, theme, tier), `${b.id} ${tier} ${theme}`).toBe(b.icon);
    }
  });

  it('names the copies so the single-file preview inlines them (scripts/inline-preview.mjs)', () => {
    for (const theme of THEMES) for (const copy of Object.values(PLATINUM_ICONS[theme])) expect(copy).toMatch(/^\/assets\/icons\/[\w@.-]+$/);
  });
});

describe('the logos', () => {
  it('are the cream gem for Gold, the white v11 gem for Platinum (Vineel, 2026-11-30) and the light beam', () => {
    expect(GEM_FILES.cream).toEqual({ tile: GEM_TILE, sprite: GEM_TURN.sprite });
    expect(GEM_FILES.white.tile).toBe(GEM_TILE_WHITE);
  });

  it('have both gems’ still and turn sprite on disk, named so the single-file preview inlines them', () => {
    for (const { tile, sprite } of Object.values(GEM_FILES)) {
      expect(files, tile).toContain(tile);
      expect(files, sprite).toContain(sprite);
      expect(tile).toMatch(/^\/assets\/icons\/[\w@.-]+$/);
      expect(sprite).toMatch(/^\/gem\/[\w@.-]+$/);
    }
  });

  it('have the light beam’s still and both loops on disk, named so the single-file preview inlines them', () => {
    for (const file of Object.values(BEAM)) {
      expect(files, file).toContain(file);
      expect(file).toMatch(/^\/assets\/logo\/[\w@.-]+$/);
      expect(inline, file).toMatch(/assets\\\/logo\\\//);
    }
  });
});

describe('Platinum grainy pictures', () => {
  it('draws each theme’s licensed picture at both sizes, the ones tier.ts names (and the boot preloads), all on disk', () => {
    const used = [...pictureCss.matchAll(/url\('([^']+)'\)/g)].map((m) => m[1]);
    const pictures = TIER_PICTURES['platinum-grainy']!;
    expect(used).toEqual([...pictures.light, ...pictures.dark]);
    for (const src of used) {
      expect(files, src).toContain(src);
      expect(src).toMatch(/^\/assets\/backdrop\/[\w@.-]+$/); // inlined by the single-file preview
    }
  });

  it('fades each picture into exactly the page colour, under a veil of the page colour (Dim)', () => {
    const [fade, dim] = pictureVeil({ x: 25, y: 0, size: 125, dim: 40, from: 40, to: 95 });
    expect(fade.startsWith('linear-gradient(to bottom, transparent 0%, transparent 40%, ')).toBe(true);
    expect(fade.endsWith(', var(--page) 95%)')).toBe(true);
    expect(dim).toBe('linear-gradient(color-mix(in oklab, var(--page) 40%, transparent), color-mix(in oklab, var(--page) 40%, transparent))');
    expect(pictureVeil({ x: 50, y: 0, size: 110, dim: 0, from: 40, to: 95 })).toHaveLength(1);
  });

  it('frames and dims the dark picture so the text over it stays readable (Vineel, 2026-11-30)', () => {
    const dark = tuning.slice(tuning.indexOf("'Grainy · dark': {"), tuning.indexOf("persist('tier-theme')"));
    expect(dark).toContain("'Size %': [125, 100, 250, 5]");
    expect(dark).toContain("'Dim %': [40, 0, 90, 1]");
  });
});
