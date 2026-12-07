import { describe, expect, it } from 'vitest';
import { GAP, MIN_HOLD, boneOpacity, effectiveStagger, passAt, type BoneTiming } from './skeleton';
import { INTRO_SKELETON } from './intro';
import tuning from './tuning.tsx?raw';

// The Skeleton panel's defaults (tuning.tsx) and the Loop clip's length (intro.ts): Vineel's tuning pasted 2026-12-06
const T: BoneTiming = { stagger: 0.05, fadeIn: 0.6, ease: [0.23, 1, 0.32, 1], between: 0.3, loop: true };
const P = INTRO_SKELETON.Skeleton.Loop.duration;
const N = 24; // the most bones on a first screen (light mode has 23 at 360 × 800, dark 22)

describe('the skeleton panel', () => {
  it("starts on Vineel's tuning", () => {
    expect(tuning).toMatch(/'Stagger ms': \[50,/);
    expect(tuning).toMatch(/'Fade in ms': \[600,/);
    expect(tuning).toMatch(/'Fade out between ms': \[300,/);
    expect(tuning).toMatch(/'Loop while loading': true/);
    expect(tuning).toMatch(/'Card panel %': \[60,/);
    expect(tuning).toMatch(/default: 'gone'/);
  });

  it('has a Loop clip long enough for the whole stagger: 50 ms over 24 bones in 2.5 s', () => {
    expect(P).toBe(2.5);
    expect(effectiveStagger(N, P, T)).toBeCloseTo(T.stagger, 9);
  });
});

describe('a pass of the skeleton', () => {
  it('starts with nothing on screen and ends with every bone showing', () => {
    for (let i = 0; i < N; i++) {
      expect(boneOpacity(0, i, N, P, T)).toBe(0);
      expect(boneOpacity(1, i, N, P, T)).toBe(1);
      expect(boneOpacity(2, i, N, P, T)).toBe(1);
      expect(boneOpacity(3, i, N, P, T)).toBe(1);
    }
  });

  it('fades the bones in one by one, in reading order', () => {
    const step = effectiveStagger(N, P, T);
    const v = (step * 5 + step / 2) / P; // the sixth bone has just started
    const o = Array.from({ length: N }, (_, i) => boneOpacity(v, i, N, P, T));
    for (let i = 1; i < N; i++) expect(o[i]).toBeLessThanOrEqual(o[i - 1]);
    expect(o[0]).toBeGreaterThan(o[5]);
    expect(o[5]).toBeGreaterThan(0);
    expect(o[6]).toBe(0);
  });

  it('holds with every bone showing before the pass ends', () => {
    const last = (N - 1) * effectiveStagger(N, P, T) + T.fadeIn;
    expect(last).toBeLessThanOrEqual(P - MIN_HOLD);
    for (let i = 0; i < N; i++) expect(boneOpacity((last + 0.01) / P, i, N, P, T)).toBe(1);
  });

  it('starts every later pass by fading the whole skeleton out together, then cascades in again', () => {
    const v = (x: number) => 1 + x / P; // seconds into the second pass
    const early = Array.from({ length: N }, (_, i) => boneOpacity(v(0.1), i, N, P, T));
    expect(new Set(early).size).toBe(1);
    expect(early[0]).toBeGreaterThan(0);
    expect(early[0]).toBeLessThan(1);
    for (let i = 0; i < N; i++) expect(boneOpacity(v(T.between + GAP / 2), i, N, P, T)).toBe(0);
    expect(boneOpacity(v(T.between + GAP + 0.1), 0, N, P, T)).toBeGreaterThan(0);
    expect(boneOpacity(v(T.between + GAP + 0.1), N - 1, N, P, T)).toBe(0);
  });

  it('with the loop off, holds after the first cascade', () => {
    for (const x of [1.05, 1.5, 2.3]) expect(boneOpacity(x, N - 1, N, P, { ...T, loop: false })).toBe(1);
  });

  it('squeezes the stagger so a long one never cuts the last bones off', () => {
    // 50 ms over the first screen's 24 bones in a 1.9 s pass: about 33 ms
    const short = 1.9;
    expect(effectiveStagger(N, short, T)).toBeCloseTo((short - (T.between + GAP) - T.fadeIn - MIN_HOLD) / (N - 1), 9);
    for (let i = 0; i < N; i++) expect(boneOpacity(1 + (short - 0.001) / short, i, N, short, T)).toBeCloseTo(1, 2);
  });

  it('counts passes past 1 while the page is still loading', () => {
    expect(passAt(0.5, P)).toEqual({ pass: 0, time: P / 2 });
    expect(passAt(1, P)).toEqual({ pass: 0, time: P });
    expect(passAt(1.5, P).pass).toBe(1);
    expect(passAt(2, P)).toEqual({ pass: 1, time: P });
  });
});
