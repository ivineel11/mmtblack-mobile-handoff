import { describe, expect, it } from 'vitest';
import { blurToPixels, kernel, sheenField, SHEEN_DEFAULTS, SHEEN_H, SHEEN_W } from './sheen';
import { BACKDROP } from '../spec/motion';
import dials from '../dev/dials.tsx?raw';
import html from '../../index.html?raw';

describe('Liquid sheen', () => {
  it("draws the backdrop studio's field exactly", () => {
    // Pixels of the studio's sheenPixels(its Gold defaults, 1.7), cells 0, 1000, 3000 and the last
    const studio = { ...SHEEN_DEFAULTS, speed: 0.25, scaleX: 3, warp: 1.25, highlight: 0.72, shadow: 0.38, blur: 6, low: '#E8C784' };
    const f = sheenField(studio, 1.7);
    const at = (cell: number) => [0, 1, 2].map((c) => Math.round(f[cell * 3 + c]));
    expect(at(0)).toEqual([253, 250, 241]);
    expect(at(1000)).toEqual([246, 232, 205]);
    expect(at(3000)).toEqual([251, 244, 232]);
    expect(at(SHEEN_W * SHEEN_H - 1)).toEqual([255, 253, 246]);
  });

  it('blurs without changing the overall colour (the kernel adds up to 1)', () => {
    for (const px of [0, 3, 6, 20]) expect(kernel(px).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    const f = sheenField(SHEEN_DEFAULTS, 0);
    const out = new Uint8ClampedArray(SHEEN_W * SHEEN_H * 4);
    blurToPixels(f, kernel(0), new Float32Array(f.length), out);
    expect(out[0]).toBe(Math.round(f[0]));
    expect(out[3]).toBe(255);
  });

  it("starts at Vineel's tuned values (2026-11-27)", () => {
    expect(SHEEN_DEFAULTS).toBe(BACKDROP.sheen);
    expect(BACKDROP.sheen).toEqual({
      speed: 0.75,
      scaleX: 2.8,
      scaleY: 4.2,
      warp: 1.8,
      highlight: 0.7,
      shadow: 0.55,
      shadowStrength: 0.85,
      blur: 9,
      fade: 0.55,
      base: '#FBF5E9',
      low: '#f7e8ca',
      high: '#FFFDF7',
    });
  });

  it('is the backdrop', () => {
    expect(BACKDROP.sheenMoving).toBe(true);
    expect(dials).toContain("'Liquid sheen': {");
  });

  it('gives Safari the sheen’s ground as the top edge', () => {
    expect(html).toContain(`<meta name="theme-color" content="${SHEEN_DEFAULTS.base.toLowerCase()}" />`);
  });
});
