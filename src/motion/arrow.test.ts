import { describe, expect, it } from 'vitest';
import { easing, frameAt, loopLength, SHAFT_TOP, STEM, STROKE, TIP, type ArrowMotion } from './arrow';
import tuning from './tuning.tsx?raw';
import svg from '../../reference/floating-button-arrow.svg?raw';

// The floating button's arrow (Figma 3259:20365) and Vineel's Arrow Down motion (icon-motion, tuned 2026-12-02)

const IN_OUT = [0.77, 0, 0.175, 1] as const;
const SOFT = [0.645, 0.045, 0.355, 1] as const;
/** Vineel's tuned values, as the Floating button · Arrow dials default to (pasted 2026-12-05) */
const VINEEL: ArrowMotion = {
  bob: { distance: 1.5, down: easing(0.7, IN_OUT), hold: 0, up: easing(0.7, IN_OUT), rest: 0.8 },
  spin: { style: 'shaft', motion: easing(1.2, SOFT), startAt: 0, turns: 1, stagger: 0, direction: 1 },
  depth: { perspective: 50, tilt: 0, edgeOn: 0, backFade: 0.4 },
};

describe('the arrow', () => {
  it("draws Figma's arrow at rest: the three strokes fill the Bounds layer (4.82, 4.5, 14.38 x 14.62)", () => {
    const [w, h] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)!.slice(1).map(Number);
    const r = STROKE / 2;
    const left = TIP.x + STEM.left.x - r;
    const right = TIP.x + STEM.right.x + r;
    const top = SHAFT_TOP.y - r;
    const bottom = TIP.y + r; // the round join under the tip
    expect(left).toBeCloseTo(4.82, 1);
    expect(right - left).toBeCloseTo(w, 1);
    expect(top).toBeCloseTo(4.5, 2);
    // Figma's tip is a touch flatter than a round join: within a tenth of a pixel
    expect(Math.abs(bottom - top - h)).toBeLessThan(0.1);
    // The stems are at 45°, as Figma's
    expect(Math.abs(STEM.left.x)).toBe(Math.abs(STEM.left.y));
  });

  it('starts and ends each loop at rest, so the loop never jumps', () => {
    const L = loopLength(VINEEL);
    expect(L).toBeCloseTo(2.2, 5); // 0.7 down + 0.7 up + 0.8 rest (the 1.2 s turn ends within it)
    for (const t of [0, L - 1e-6]) {
      const f = frameAt(t, VINEEL);
      expect(f.y).toBeCloseTo(0, 3);
      expect(f.left.end.x).toBeCloseTo(TIP.x + STEM.left.x, 3);
      expect(f.right.end.x).toBeCloseTo(TIP.x + STEM.right.x, 3);
      expect(f.left.behind || f.right.behind).toBe(false);
    }
  });

  it('bobs down by Distance px and turns the head around the shaft, one stem passing behind it', () => {
    const bottom = frameAt(0.7, VINEEL);
    expect(bottom.y).toBeCloseTo(1.5, 3);
    let behind = false;
    for (let t = 0; t < 1.2; t += 1 / 60) behind ||= frameAt(t, VINEEL).left.behind;
    expect(behind).toBe(true);
    // Half way round, the stems have swapped sides
    const half = frameAt(0.6, VINEEL);
    expect(half.left.end.x).toBeGreaterThan(TIP.x);
  });

  it("defaults the Floating button · Arrow dials to Vineel's tuned values", () => {
    const arrow = tuning.slice(tuning.indexOf("const fab = useDialKit("), tuning.indexOf('{ ...persist(\'floating-button\')'));
    expect(arrow).toContain("'Starts after open ms': [50, 0, 6000, 50]");
    expect(arrow).toContain("'Distance px': [1.5, 0, 8, 0.25]");
    expect(arrow).toContain("Back: { type: 'spring' as const, visualDuration: 0.35, bounce: 0.2 }");
    expect(arrow).toContain('Down: ease(0.7, [0.77, 0, 0.175, 1])');
    expect(arrow).toContain('Up: ease(0.7, [0.77, 0, 0.175, 1])');
    expect(arrow).toContain("'Hold ms': [0, 0, 1000, 10]");
    expect(arrow).toContain("'Rest ms': [800, 0, 3000, 10]");
    expect(arrow).toContain("default: 'shaft'");
    expect(arrow).toContain('Spin: ease(1.2, [0.645, 0.045, 0.355, 1])');
    expect(arrow).toContain("Turns: [1, 0.5, 4, 0.5]");
    expect(arrow).toContain("'Back fade': [0.4, 0, 0.8, 0.05]");
    expect(arrow).toContain("'Perspective px': [50, 12, 240, 1]");
    expect(arrow).toContain("'Camera tilt °': [0, 0, 60, 1]");
  });
});
