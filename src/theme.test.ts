import { describe, expect, it } from 'vitest';
import html from '../index.html?raw';
import css from './styles/global.css?raw';
import { defaultChoice, resolveTheme, TOP_EDGE } from './theme';
import { DARK_ICONS, themedIcon } from './icons';
import { benefits, earnings } from './data/landing';

// Every icon on disk, by its path on the page
const svgs = Object.fromEntries(
  Object.entries(import.meta.glob('../public/assets/icons/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>).map(([f, text]) => [
    f.replace('../public', ''),
    text,
  ]),
);

describe('theme', () => {
  it('follows ?theme=, then the build, then the phone', () => {
    expect(defaultChoice('?theme=dark', undefined)).toBe('dark');
    expect(defaultChoice('?theme=light', 'dark')).toBe('light');
    expect(defaultChoice('?theme=sepia', 'dark')).toBe('dark');
    expect(defaultChoice('', undefined)).toBe('auto');
    expect(defaultChoice('?w=440', 'sepia')).toBe('auto');
  });

  it('Auto takes the phone’s setting; Light and Dark force one', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('tints Safari’s status bar with the backdrop’s top edge in both themes (index.html and global.css agree)', () => {
    expect(html).toContain(`<meta name="theme-color" content="${TOP_EDGE.light}" />`);
    expect(html).toContain(`setAttribute('content', '${TOP_EDGE.dark}')`);
    expect(css).toContain(`--top-edge: ${TOP_EDGE.light};`);
    expect(css).toContain(`--top-edge: ${TOP_EDGE.dark};`);
  });
});

// The dark palette's own values (global.css, :root[data-theme='dark'])
const darkBlock = (() => {
  const start = css.indexOf(":root[data-theme='dark'] {");
  return css.slice(start, css.indexOf('}', start));
})();
const token = (name: string) => {
  const m = darkBlock.match(new RegExp(`--${name}: (#[0-9a-f]{6});`));
  if (!m) throw new Error(`no dark --${name}`);
  return m[1];
};
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('dark palette', () => {
  it('keeps every kind of text readable on the cards and the page (WCAG AA, 4.5:1)', () => {
    for (const text of ['ink', 'ink-strong', 'text-secondary', 'text-muted', 'link', 'tick']) {
      for (const ground of ['surface', 'page']) {
        expect(contrast(token(text), token(ground)), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('lifts the cards a step off the page', () => {
    expect(luminance(token('surface'))).toBeGreaterThan(luminance(token('page')));
    expect(luminance(token('cream-tile'))).toBeGreaterThan(luminance(token('surface')));
  });
});

describe('dark icons', () => {
  it('has a dark copy of every icon the page draws in colour, and both files exist', () => {
    // The drawn (SVG) icons; the benefit rows' gold renders and the myCash coin are pictures, the same in both themes
    const used = [...benefits.items, ...earnings.items].map((i) => i.icon).filter((src) => src.endsWith('.svg'));
    for (const src of used) expect(DARK_ICONS[src], src).toBeDefined();
    for (const [light, dark] of Object.entries(DARK_ICONS)) {
      expect(svgs[light], light).toBeDefined();
      expect(svgs[dark], dark).toBeDefined();
    }
  });

  it('changes only the colours: each dark copy is the same drawing', () => {
    const shape = (src: string) => svgs[src].replace(/#[0-9A-Fa-f]{6}/g, '#');
    for (const [light, dark] of Object.entries(DARK_ICONS)) expect(shape(dark), dark).toBe(shape(light));
  });

  it('draws the light icons in light mode and anything without a dark copy as it is', () => {
    expect(themedIcon('/assets/icons/back.svg', 'light')).toBe('/assets/icons/back.svg');
    expect(themedIcon('/assets/icons/back.svg', 'dark')).toBe('/assets/icons/back-dark.svg');
    expect(themedIcon('/assets/icons/mycash@3x.webp', 'dark')).toBe('/assets/icons/mycash@3x.webp');
    for (const b of benefits.items) expect(themedIcon(b.icon, 'dark'), b.id).toBe(b.icon);
  });

  it('names the dark copies so the single-file preview inlines them (scripts/inline-preview.mjs)', () => {
    for (const dark of Object.values(DARK_ICONS)) expect(dark).toMatch(/^\/assets\/icons\/[\w@.-]+$/);
  });
});
