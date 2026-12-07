import { describe, expect, it } from 'vitest';
import { BEAM, LOGO_STILL, holdStep } from './loader';

// The light beam logo, with the skeleton while the page loads (Vineel, 2026-12-07)
describe('the logo', () => {
  it('is the light beam, its still the loop\'s first frame', () => {
    expect(LOGO_STILL).toBe(BEAM.still);
    expect(BEAM).toEqual({ still: '/assets/logo/logo-beam@4x.webp', hevc: '/assets/logo/logo-beam.mov', webm: '/assets/logo/logo-beam.webm' });
  });
});

// The loader held while the page loads hands over only as a pass (or turn) ends (Codex review on PR 39, 2026-12-06)
describe('holding the loader while the page loads', () => {
  const run = (from: number, step: number, readyAt: number) => {
    let phase = from;
    for (let i = 0; i < 1000; i++) {
      const h = holdStep(phase, step, phase >= readyAt);
      phase = h.phase;
      if (h.release) return phase;
    }
    return Infinity;
  };

  it('never hands over while it is still loading', () => {
    expect(holdStep(0.99, 0.02, false).release).toBe(false);
    expect(run(0, 0.01, Infinity)).toBe(Infinity);
  });

  it('finishes the pass under way when loading ends, however many passes it has made', () => {
    // Done half way through the first held pass, and half way through the third: each plays its pass out
    expect(run(0, 0.01, 0.5)).toBeCloseTo(1, 1);
    expect(run(0, 0.01, 2.5)).toBeCloseTo(3, 1);
    expect(holdStep(2.5, 0.01, true).release).toBe(false);
    expect(holdStep(2.995, 0.01, true).release).toBe(true);
  });
});

