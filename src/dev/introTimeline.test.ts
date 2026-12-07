// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { computeClipState, computeStaticTimeline } from 'dialkit/timeline';
import { CLIPS, clipState, settledAt } from '../motion/timeline';
import { INTRO } from '../spec/motion';
import { PARSED, TIMELINE, clipSettledAt } from './introConfig';

// The live site plays the intro with its own clock (src/motion/timeline.ts); the inspect build plays the same spec on
// DialKit's timeline. Both must put every clip in the same place at every moment.
describe('the intro, live and on the dock', () => {
  const dock = computeStaticTimeline(PARSED, {}).clips;

  it('has the same clips at the same times', () => {
    expect(dock.map((c) => [c.key, c.at, c.duration])).toEqual(CLIPS.map((c) => [c.key, c.at, c.duration]));
    expect(TIMELINE.duration).toBe(INTRO.duration);
    for (const c of dock) expect(clipSettledAt(c)).toBeCloseTo(settledAt(CLIPS.find((x) => x.key === c.key)!), 9);
  });

  // The two solve the cubic-bézier curves differently: they agree to within a ten-thousandth of each move (measured
  // 2026-12-08: at most 0.004%, 0.002 px of the sections' 50 px rise)
  it('gives every clip the same values at every moment', () => {
    for (const c of dock) {
      const live = CLIPS.find((x) => x.key === c.key)!;
      for (let t = -0.1; t <= INTRO.duration + 0.1; t += 0.005) {
        const want = computeClipState(c, t).current as Record<string, number>;
        const got = clipState(live, t);
        for (const k of Object.keys(want)) {
          const move = Math.abs(live.to[k] - live.from[k]);
          expect(Math.abs(got[k] - want[k]), `${c.key} ${k} at ${t.toFixed(3)} s`).toBeLessThanOrEqual(1e-4 * move);
        }
      }
    }
  });
});
