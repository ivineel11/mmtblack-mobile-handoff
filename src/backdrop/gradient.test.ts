import { describe, expect, it } from 'vitest';
import css from './GradientBackdrop.module.css?raw';
import { driftLimit, PICTURES } from './GradientBackdrop';
import tuning from '../motion/tuning.tsx?raw';

// The pictures on disk, by their path on the page
const pictures = Object.keys(import.meta.glob('../../public/assets/backdrop/*.webp')).map((f) => f.replace('../../public', ''));

describe('gradient backdrop', () => {
  it('never drifts far enough to show the picture’s edge', () => {
    expect(driftLimit(1)).toBe(0);
    expect(driftLimit(1.08)).toBeCloseTo(14.4); // a 1.08 zoom covers a 10 px drift
    expect(driftLimit(1.2)).toBeCloseTo(36);
  });

  it('draws a picture for each theme at both sizes, and every one is on disk', () => {
    const used = [...css.matchAll(/url\('([^']+)'\)/g)].map((m) => m[1]);
    // The stylesheet's pictures are the ones the boot preloads (PICTURES), light then dark, 1x then 2x
    expect(used).toEqual([...PICTURES.light, ...PICTURES.dark]);
    for (const src of used) expect(pictures, src).toContain(src);
  });

  it('places the picture as Vineel tuned it: as tall as the frame, from its top, at its right edge, still', () => {
    expect(css).toContain('background-position: var(--pic-x, 50%) var(--pic-y, 0%);');
    expect(css).toContain('background-size: auto var(--pic-size, 100%);');
    expect(tuning).toContain("'Horizontal %': [100, 0, 100, 1]");
    expect(tuning).toContain("'Vertical %': [0, 0, 100, 1]");
    expect(tuning).toContain("'Size %': [100, 100, 250, 5]");
    expect(tuning).toContain('Drift: false,');
    expect(tuning).toContain("'Drift px': [0, 0, 20, 1]");
    expect(tuning).toContain("'Drift zoom': [1, 1, 1.2, 0.01]");
  });

  it('draws dark mode’s picture as the frame itself (Figma 3163:10288), growing to cover a wider frame', () => {
    expect(PICTURES.dark[0]).toMatch(/dark-golden-arc-smooth-720\.webp$/);
    expect(css).toContain('background-size: max(100%, calc(var(--pic-k, 1) * 360px)) auto;');
  });

  it('fades into the page as the satin does (solid to 55%, then gone at the bottom)', () => {
    expect(css).toContain('linear-gradient(to bottom, transparent 55%, var(--page) 100%)');
  });
});
