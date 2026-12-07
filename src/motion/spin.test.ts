// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { computeStaticTimeline, parseTimelineConfig } from 'dialkit/timeline';
import { INTRO_GEM, clipSettledAt } from './intro';
import { frameAt, renderAngle, spinAt, spinDoneAt, spinOn, speedAt, type Spin } from './spin';
import tuning from './tuning.tsx?raw';

// The gem spin's timeline (?loader=gem)
const clips = computeStaticTimeline(parseTimelineConfig(INTRO_GEM), {}).clips;
const clip = (key: string) => clips.find((c) => c.key === key)!;
// The Gem spin panel's defaults (tuning.tsx): one turn in flight at the loader's own speed,
// then still (Vineel, 2026-11-26)
const loaderTurn = clip('Loader.Gem turn');
const D = loaderTurn.duration;
const DEFAULT: Spin = { turns: 1, pace: 'loader', turnTime: D, spinUp: 0.25, slowDown: 0.3, idle: 0 };
const LOOP: Spin = { ...DEFAULT, idle: 1 / 10 };
// The earlier turn, fitted into the flight (Gem spin · Turn speed · Fit the flight)
const FIT: Spin = { ...DEFAULT, pace: 'flight' };
const FIT_LOOP: Spin = { ...FIT, idle: 1 / 10 };
const flight = clip('Gem flight');
const settle = clipSettledAt(flight) - flight.at;

describe('the turn sprite', () => {
  it('reads the render through its own easing, so the loader turns exactly as before', () => {
    for (let p = 0.05; p < 1; p += 0.05) expect(frameAt(renderAngle(p))).toBeCloseTo(p * 70, 3);
  });

  it('finds the poses measured in the frames: edge-on at 24 and 45, facing front at 0 and 70', () => {
    expect(frameAt(0)).toBe(0);
    expect(frameAt(3)).toBe(0);
    expect(Math.abs(frameAt(0.25) - 24)).toBeLessThan(1);
    expect(Math.abs(frameAt(0.75) - 45.5)).toBeLessThan(1);
  });
});

describe('gem spin at the loader\'s pace (the default)', () => {
  it('is set as the default in the Gem spin panel', () => {
    expect(tuning.match(/'Turn speed': \{[\s\S]*?default: '(\w+)'/)?.[1]).toBe('loader');
  });

  it('turns exactly like one loop of the loader: same length, same easing, from rest to rest facing front', () => {
    expect(spinAt(0, settle, DEFAULT)).toBe(0);
    for (let t = 0.05; t < D; t += 0.05) expect(spinAt(t, settle, DEFAULT)).toBeCloseTo(renderAngle(t / D), 9);
    expect(spinAt(D, settle, DEFAULT)).toBe(1);
    expect(speedAt(0.001, settle, DEFAULT)).toBeLessThan(0.05);
    expect(speedAt(D - 0.001, settle, DEFAULT)).toBeLessThan(0.05);
    // Its fastest is the loader's fastest, far slower than the turn squeezed into the flight
    const peak = (sp: Spin) => Math.max(...Array.from({ length: 400 }, (_, i) => speedAt(i / 100 + 1e-3, settle, sp)));
    expect(peak(DEFAULT)).toBeLessThan(peak(FIT) / 2);
  });

  it('carries on through the landing and stays still once its turns are done', () => {
    expect(D).toBeGreaterThan(settle);
    expect(spinDoneAt(settle, DEFAULT)).toBeCloseTo(D, 9);
    for (const t of [D + 0.01, D + 1, 60]) expect(spinAt(t, settle, DEFAULT)).toBe(1);
    for (const turns of [2, 3]) {
      const sp = { ...DEFAULT, turns };
      for (let k = 1; k <= turns; k++) expect(spinAt(k * D, settle, sp)).toBeCloseTo(k, 9);
      expect(spinAt(turns * D + 5, settle, sp)).toBe(turns);
    }
  });

  it('follows the loader when the Gem turn clip is retimed', () => {
    const slower = { ...DEFAULT, turnTime: 2.4 };
    expect(spinAt(1.2, settle, slower)).toBeCloseTo(0.5, 9);
    expect(spinAt(2.4, settle, slower)).toBe(1);
  });

  it('with the slow loop, eases into it from rest once its turns are done', () => {
    expect(spinAt(D, settle, LOOP)).toBeCloseTo(1, 9);
    expect(speedAt(D + 2, settle, LOOP)).toBeCloseTo(0.1, 6);
    expect(speedAt(60, settle, LOOP)).toBeCloseTo(0.1, 6);
  });
});

describe('gem spin fitted into the flight', () => {
  it('leaves the loader at rest and spins up smoothly', () => {
    expect(spinAt(0, settle, FIT)).toBe(0);
    expect(speedAt(0.001, settle, FIT)).toBeLessThan(0.05);
    expect(speedAt(FIT.spinUp + 0.01, settle, FIT)).toBeGreaterThan(1);
  });

  it('makes exactly its whole turns and comes to rest facing front as the gem settles, then stays still', () => {
    for (const turns of [1, 2, 3]) {
      const sp = { ...FIT, turns };
      expect(spinDoneAt(settle, sp)).toBeCloseTo(settle, 9);
      expect(spinAt(settle, settle, sp)).toBeCloseTo(turns, 9);
      expect(speedAt(settle - 0.001, settle, sp)).toBeLessThan(0.05);
      for (const t of [settle + 0.01, settle + 1, 60]) expect(spinAt(t, settle, sp)).toBe(turns);
    }
  });

  it('with the slow loop, slows only to the loop and keeps turning', () => {
    expect(spinAt(settle, settle, FIT_LOOP)).toBeCloseTo(1, 9);
    expect(speedAt(settle + 2, settle, FIT_LOOP)).toBeCloseTo(0.1, 6);
    expect(speedAt(60, settle, FIT_LOOP)).toBeCloseTo(0.1, 6);
  });
});

describe('gem spin, either pace', () => {
  it('never jumps: the angle only moves on, never more than the peak speed allows in a frame', () => {
    const cases = [DEFAULT, LOOP, FIT, FIT_LOOP, { ...DEFAULT, turns: 3 }]
      .flatMap((sp) => [sp, { ...sp, turns: 0 }])
      .concat([{ ...FIT, spinUp: 0, slowDown: 0 }, { ...FIT, spinUp: 1, slowDown: 1 }]);
    for (const sp of cases) {
      const peak = Math.max(...Array.from({ length: 1200 }, (_, i) => speedAt(i / 120 + 1e-3, settle, sp)));
      let prev = 0;
      for (let t = 0; t < 10; t += 1 / 120) {
        const a = spinAt(t, settle, sp);
        expect(a - prev).toBeGreaterThanOrEqual(-1e-9);
        expect(a - prev).toBeLessThan(peak / 120 + 1e-3);
        prev = a;
      }
    }
  });

  it('with no turn in flight, never turns', () => {
    for (const sp of [DEFAULT, FIT]) for (let t = 0; t < 8; t += 0.25) expect(spinAt(t, settle, { ...sp, turns: 0 })).toBe(0);
  });

  it('carries on after the timeline ends exactly where it left off', () => {
    const end = 5 - flight.at;
    for (const sp of [DEFAULT, LOOP, FIT, FIT_LOOP, { ...DEFAULT, turns: 3 }]) {
      const step = spinOn(end, settle, sp);
      expect(step(0, sp)).toBeCloseTo(spinAt(end, settle, sp), 9);
      expect(step(10, sp)).toBeCloseTo(spinAt(end + 10, settle, sp), 9);
    }
  });

  it('tuned live, eases into a loop or back to rest facing front without a jump', () => {
    const end = 5 - flight.at;
    const step = spinOn(end, settle, DEFAULT);
    expect(step(1, DEFAULT)).toBe(1);
    // Slow loop switched on: starts gently from where it is
    expect(step(2, LOOP)).toBe(1);
    expect(step(2 + 1 / 60, LOOP) - 1).toBeLessThan(0.1 / 60);
    const turning = step(5, LOOP);
    expect(turning).toBeGreaterThan(1);
    // ...and off again: slows to the next whole turn and stays there
    expect(step(5, DEFAULT)).toBeCloseTo(turning, 9);
    const rest = step(30, DEFAULT);
    expect(rest).toBeCloseTo(Math.round(rest), 9);
    expect(step(40, DEFAULT)).toBeCloseTo(rest, 9);
  });
});

describe('load time', () => {
  // Vineel, 2026-11-26: the default load shows two whole turns, then the gem flies
  it('is two whole turns of the loader by default', () => {
    // The gem spin's Load time (the skeleton has its own)
    const load = Number(tuning.match(/'Load time ms': \[loadMs \?\? \(GEM_LOADER \? (\d+)/)?.[1]);
    const showAfter = Number(tuning.match(/'Show loader after ms': \[(\d+)/)?.[1]);
    const turn = clip('Loader.Gem turn');
    expect(load).toBe(4150);
    expect((load - showAfter - turn.at * 1000) / (turn.duration * 1000)).toBeCloseTo(2, 9);
  });
});
