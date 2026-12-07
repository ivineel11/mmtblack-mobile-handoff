import { describe, expect, it } from 'vitest';
import { blurToPixels, kernel, sheenField, SHEEN_DEFAULTS, SHEEN_H, SHEEN_W } from './sheen';
import tuning from '../motion/tuning.tsx?raw';
import { TOP_EDGE } from '../theme';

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

  it("starts every dial at Vineel's tuned default", () => {
    const block = tuning.slice(tuning.indexOf("'Liquid sheen': {"), tuning.indexOf("persist('backdrop')"));
    const dial = (name: string) => Number(new RegExp(`'?${name}'?: \\[([\\d.]+),`).exec(block)?.[1]);
    expect(dial('Speed')).toBe(SHEEN_DEFAULTS.speed);
    expect(dial('Pattern width')).toBe(SHEEN_DEFAULTS.scaleX);
    expect(dial('Pattern height')).toBe(SHEEN_DEFAULTS.scaleY);
    expect(dial('Warp')).toBe(SHEEN_DEFAULTS.warp);
    expect(dial('Highlight threshold')).toBe(SHEEN_DEFAULTS.highlight);
    expect(dial('Shadow threshold')).toBe(SHEEN_DEFAULTS.shadow);
    expect(dial('Shadow strength')).toBe(SHEEN_DEFAULTS.shadowStrength);
    expect(dial('Softness')).toBe(SHEEN_DEFAULTS.blur);
    expect(dial('Fade out at %') / 100).toBe(SHEEN_DEFAULTS.fade);
    for (const hex of [SHEEN_DEFAULTS.base, SHEEN_DEFAULTS.low, SHEEN_DEFAULTS.high]) expect(block).toContain(`default: '${hex}'`);
  });

  it('is the light backdrop by default, and the golden arc stays dark mode’s (Vineel, 2026-11-29)', () => {
    const panel = tuning.slice(tuning.indexOf("'Backdrop',"), tuning.indexOf("persist('backdrop')"));
    const light = panel.slice(panel.indexOf('Light: {'), panel.indexOf('Dark: {'));
    const dark = panel.slice(panel.indexOf('Dark: {'), panel.indexOf("'Liquid sheen': {"));
    expect(light).toContain("{ value: 'sheen', label: 'Liquid sheen' }");
    expect(light).toContain(": 'sheen',");
    expect(dark).not.toContain("'sheen'");
    expect(dark).toContain("backdropParam === 'satin' ? 'satin' : 'gradient'");
    expect(tuning).toContain("light: pick(bk.Light, ['sheen', 'satin', 'gradient'] as const, 'sheen')");
  });

  it('gives Safari the sheen’s ground as the light top edge', () => {
    expect(TOP_EDGE.light).toBe(SHEEN_DEFAULTS.base.toLowerCase());
  });
});
