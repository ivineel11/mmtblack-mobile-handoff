import { describe, expect, it } from 'vitest';
import { FRAME, MAX_WIDTH, fitFor } from './layout';

// How the 360 design fits a phone (Vineel, 2026-11-25: "Grow fully with width")
describe('grow with width', () => {
  it('draws Figma 1:1 at 360', () => {
    expect(fitFor(360)).toEqual({ width: 360, k: 1, layoutWidth: 360, columnWidth: 360 });
  });

  it('grows everything together on wider phones, so every phone shows the 360 layout', () => {
    for (const w of [375, 390, 393, 402, 412, 430, 440]) {
      const fit = fitFor(w);
      expect(fit.k).toBeCloseTo(w / FRAME, 4);
      // (within a hundredth of a pixel: k is rounded to 4 decimals)
      expect(fit.layoutWidth).toBeCloseTo(FRAME, 1);
      expect(fit.columnWidth).toBeCloseTo(FRAME, 1);
      expect(fit.layoutWidth * fit.k).toBeCloseTo(w, 2);
    }
  });

  it('stops growing at 440 (122%)', () => {
    expect(fitFor(440).k).toBe(1.2222);
    expect(fitFor(600).k).toBe(1.2222);
    expect(fitFor(1024).k).toBe(1.2222);
  });

  it('keeps the 440 look on foldables and tablets: a 440 column, centred', () => {
    const fit = fitFor(800);
    expect(fit.columnWidth * fit.k).toBeCloseTo(MAX_WIDTH, 2);
    expect(fit.layoutWidth * fit.k).toBeCloseTo(800, 2);
  });

  it('shrinks to fit narrower phones (320), so nothing reflows below 360', () => {
    const fit = fitFor(320);
    expect(fit.k).toBe(0.8889);
    expect(fit.layoutWidth).toBeCloseTo(FRAME, 1);
    expect(fit.layoutWidth * fit.k).toBeCloseTo(320, 2);
  });

  it('never grows at 0%: Figma type with a wider layout', () => {
    expect(fitFor(440, 0)).toEqual({ width: 440, k: 1, layoutWidth: 440, columnWidth: 440 });
  });

  it('grows half way at 50%', () => {
    expect(fitFor(440, 0.5).k).toBe(1.1111);
  });
});
