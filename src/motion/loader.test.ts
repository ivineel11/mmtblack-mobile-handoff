import { describe, expect, it } from 'vitest';
import { GEM, GEM_COLOUR, LOADER, LOGO, LOGO_LABELS, LOGO_STILL, holdStep, loaderFor, pickLogo } from './loader';
import { BEAM, GEM_FILES } from './gemLoop';
import tuning from './tuning.tsx?raw';

// The logo picks the loader (Vineel, 2026-12-07): the light beam with the skeleton by default, the Gold or Platinum gem
// with the gem spin
describe('the logo and its loader', () => {
  it('is the light beam with the skeleton unless asked for a gem', () => {
    expect(LOGO).toBe('beam');
    expect(LOADER).toBe('skeleton');
    expect(LOGO_STILL).toBe(BEAM.still);
    expect(pickLogo('', null)).toBe('beam');
    expect(pickLogo('?logo=nonsense', 'nonsense')).toBe('beam');
  });

  it('gives the light beam the skeleton and each gem the gem spin', () => {
    expect(loaderFor('beam')).toBe('skeleton');
    expect(loaderFor('gold')).toBe('gem');
    expect(loaderFor('platinum')).toBe('gem');
    expect(LOGO_LABELS).toEqual({ beam: 'Light beam', gold: 'Gold gem', platinum: 'Platinum gem' });
  });

  it('draws the cream gem for Gold and the white gem for Platinum', () => {
    expect(GEM_COLOUR).toBe('cream');
    expect(GEM).toBe(GEM_FILES.cream);
    expect(tuning).not.toMatch(/'Platinum gem'/);
  });

  it('follows ?logo= first, then the older ?loader=, then the choice saved from Playback · Logo', () => {
    expect(pickLogo('?logo=gold', 'platinum')).toBe('gold');
    expect(pickLogo('?logo=platinum', null)).toBe('platinum');
    expect(pickLogo('?logo=beam&loader=gem', 'gold')).toBe('beam');
    expect(pickLogo('?loader=gem', 'beam')).toBe('gold');
    expect(pickLogo('?loader=gem&tier=platinum-grey', null)).toBe('platinum');
    expect(pickLogo('?loader=gem&tier=platinum-grainy', null)).toBe('platinum');
    expect(pickLogo('?loader=gem&tier=gold', null)).toBe('gold');
    expect(pickLogo('?loader=skeleton', 'gold')).toBe('beam');
    expect(pickLogo('', 'platinum')).toBe('platinum');
    expect(pickLogo('?tier=gold', 'nonsense')).toBe('beam');
  });

  it('can be switched in Playback, and each loader shows only its own panels', () => {
    expect(tuning).toMatch(/Logo: \{\s+type: 'select',\s+options: LOGOS/);
    expect(tuning).toMatch(/const skeleton = GEM_LOADER \? defaultsOf\(SKELETON_DIALS\) : useDialKit\('Skeleton'/);
    expect(tuning).toMatch(/const path = GEM_LOADER \? useGemHandOff\(\) : defaultsOf\(GEM_HAND_OFF_DIALS\)/);
    expect(tuning).toMatch(/const spin = GEM_LOADER \? useDialKit\('Gem spin'/);
    expect(tuning).toMatch(/const look = GEM_LOADER \? useDialKit\('Loader look'/);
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

