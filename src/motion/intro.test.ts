// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { computeStaticTimeline, parseTimelineConfig } from 'dialkit/timeline';
import { BRAND_CLIP, BRAND_LINES, BUTTON_IN_CLIP, BUTTON_OPEN_CLIP, FAMILY_SIZE, INTRO, INTRO_GEM, INTRO_ID, INTRO_SKELETON, LOOP_CLIP, NUMBERS, NUMBERS_CLIP, PARSED, SECTIONS, SECTIONS_CLIP, SKELETON_OUT_CLIP, clipRestAt, clipSettledAt, clipValue, sample, trackValue } from './intro';
import tuning from './tuning.tsx?raw';

const clips = computeStaticTimeline(PARSED, {}).clips;
const clip = (key: string) => {
  const c = clips.find((x) => x.key === key);
  if (!c) throw new Error(`No clip ${key}`);
  return c;
};

// The skeleton (Vineel, 2026-12-06), the default loader: one pass of it, then it fades out as the page comes in;
// nothing flies in. The gem spin is the other loader, its own timeline (below).
describe('skeleton', () => {
  it('is the default, and has no gem loader or flight in it', () => {
    expect(INTRO).toBe(INTRO_SKELETON);
    expect(clips.map((c) => c.group ?? c.key)).not.toContain('Loader');
    expect(clips.map((c) => c.key)).not.toContain('Gem flight');
  });

  it('plays one linear pass from the start, then fades out at the end of it', () => {
    const loop = clip(LOOP_CLIP);
    const out = clip(SKELETON_OUT_CLIP);
    expect(loop.at).toBe(0);
    sample(clips, loop.at + loop.duration / 2, { brand: 90, sections: 200, numbers: 60 });
    expect(clipValue(LOOP_CLIP, 'loop').get()).toBeCloseTo(0.5, 5);
    expect(Math.abs(out.at - (loop.at + loop.duration))).toBeLessThan(0.05);
    sample(clips, out.at - 0.01, { brand: 90, sections: 200, numbers: 60 });
    expect(clipValue(SKELETON_OUT_CLIP, 'opacity').get()).toBe(1);
    sample(clips, clipSettledAt(out) + 0.01, { brand: 90, sections: 200, numbers: 60 });
    expect(clipValue(SKELETON_OUT_CLIP, 'opacity').get()).toBe(0);
  });

  // Vineel's tuning (2026-12-06): Page enters · Once it has gone
  it('brings the page in once the skeleton has gone, never before it starts to', () => {
    const out = clip(SKELETON_OUT_CLIP);
    for (const c of clips) {
      if (/^(Brand|Sections|Numbers|Floating button)\./.test(c.key)) expect(c.at).toBeGreaterThan(out.at);
    }
    expect(clip(BRAND_CLIP).at).toBeCloseTo(clipSettledAt(out), 5);
  });
});

// The trial intro (Vineel, 2026-11-27, his tuned values), after the skeleton since 2026-12-06: the gem, the name, tier
// and validity one after another, then the five sections one by one, each in one piece. These guard it against
// an accidental edit; when Vineel pastes new values, update the snapshot with `npm run test:unit -- -u`.
describe('timing', () => {
  it('keeps the key moments of the intro', () => {
    // Vineel's tuning (pasted 2026-12-06, the second paste: a 2.5 s Loop)
    expect(clip(LOOP_CLIP).duration).toBe(2.5);
    expect(clip(SKELETON_OUT_CLIP).at).toBe(2.51);
    expect(clip(SKELETON_OUT_CLIP).duration).toBe(0.05);
    expect(clip(BRAND_CLIP).at).toBe(2.56);
    expect(clip(SECTIONS_CLIP).at).toBe(3.01);
    expect(clip(NUMBERS_CLIP).at).toBe(3.01);
    expect(clip(BUTTON_IN_CLIP).at).toBe(4.36);
    expect(clip(BUTTON_OPEN_CLIP).at).toBe(4.76);
    expect(INTRO.duration).toBe(7.5);
  });

  it('keeps every clip where it was tuned', () => {
    expect(clips.map((c) => ({ clip: c.key, at: c.at, duration: c.duration }))).toMatchSnapshot();
  });

  it("keeps the saved-settings ids, so Vineel's saved dials still load", () => {
    expect(INTRO_ID).toBe('mmtblack-mobile:intro:v1');
    expect(tuning).toContain('id: `mmtblack-mobile:${id}:v1`');
    const panels = [...tuning.matchAll(/persist\('([\w-]+)'\)/g)].map((m) => m[1]);
    // The gem spin's panels (flight-path, gem-spin, loader-look) keep their ids from before the skeleton, so its tuning
    // comes back with it
    expect([...new Set(panels)]).toEqual(['flight-path', 'preview', 'skeleton', 'gem-spin', 'loader-look', 'stagger', 'numbers', 'app-bar', 'press', 'more-benefits', 'benefit-details', 'satin', 'backdrop', 'tier-theme', 'floating-button']);
  });
});

// The gem spin (live until 2026-12-06, now ?loader=gem or Playback · Loader): main's timeline as it was, Vineel's tuning,
// under its own saved-settings id (intro.ts)
describe('gem spin', () => {
  const gemClips = computeStaticTimeline(parseTimelineConfig(INTRO_GEM), {}).clips;
  const gem = (key: string) => {
    const c = gemClips.find((x) => x.key === key);
    if (!c) throw new Error(`No clip ${key}`);
    return c;
  };
  const flight = gem('Gem flight');

  it('keeps the key moments of the intro (Vineel, 2026-11-27)', () => {
    expect(gem('Loader.Gem in').at).toBe(0);
    expect(gem('Loader.Gem turn').duration).toBe(1.8);
    expect(flight.at).toBe(2.15);
    expect(gem('Brand.Name, tier, validity').at).toBe(2.6);
    expect(gem('Sections.Spend → Compare').at).toBe(2.95);
    expect(gem('Numbers.Spends, bookings').at).toBe(2.95);
    expect(gem(BUTTON_IN_CLIP).at).toBe(4.3);
    expect(gem(BUTTON_OPEN_CLIP).at).toBe(4.7);
    expect(INTRO_GEM.duration).toBe(5.5);
    expect(gemClips.map((c) => c.group ?? c.key)).not.toContain('Skeleton');
  });

  it('keeps every clip where it was tuned', () => {
    expect(gemClips.map((c) => ({ clip: c.key, at: c.at, duration: c.duration }))).toMatchSnapshot();
  });

  it('enters everything after the gem has started to land', () => {
    for (const c of gemClips) {
      if (/^(Brand|Sections)\./.test(c.key)) expect(c.at).toBeGreaterThan(flight.at);
    }
  });

  it('runs the spring until it is truly at rest, then sits exactly on the brand gem', () => {
    const rest = clipRestAt(flight);
    // At true rest it is within a third of a pixel over a ~300 px flight...
    expect(Math.abs(1 - (trackValue(flight, 'Travel', rest) ?? 0)) * 300).toBeLessThan(0.3);
    // ...and from then on exactly in place
    expect(trackValue(flight, 'Travel', rest + 0.001)).toBe(1);
    expect(trackValue(flight, 'Travel', flight.at)).toBe(0);
  });

  it('overshoots a little and comes back (the landing bounce)', () => {
    let peak = 0;
    for (let t = flight.at; t < clipRestAt(flight); t += 1 / 120) peak = Math.max(peak, trackValue(flight, 'Travel', t) ?? 0);
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.1);
  });

  it('never ends any clip before DialKit thinks it has settled', () => {
    for (const c of gemClips) expect(clipRestAt(c)).toBeGreaterThanOrEqual(clipSettledAt(c));
  });
});

describe('cascade', () => {
  // Vineel's tuned Stagger panel (2026-11-27)
  const step = { brand: 90, sections: 200, numbers: 60 };
  const at = (key: string, i: number, t: number) => {
    sample(clips, t, step);
    return clipValue(key, 'opacity', i).get();
  };

  it('brings in the gem, the name, then the tier, then the validity, each with a blur', () => {
    const c = clip(BRAND_CLIP);
    expect(BRAND_LINES).toEqual(['gem', 'name', 'tier', 'validity']);
    // Just after the name starts: the gem is on its way, the name has only begun, the tier hasn't
    const t = c.at + step.brand / 1000 + 0.01;
    expect(at(BRAND_CLIP, 0, t)).toBeGreaterThan(at(BRAND_CLIP, 1, t));
    expect(at(BRAND_CLIP, 1, t)).toBeGreaterThan(0);
    expect(at(BRAND_CLIP, 2, t)).toBe(0);
    sample(clips, c.at, step);
    expect(clipValue(BRAND_CLIP, 'blur', 0).get()).toBeGreaterThan(0);
  });

  it('brings in the five sections one by one, in page order', () => {
    expect(SECTIONS).toEqual(['spend', 'earnings', 'benefits', 'about', 'compare']);
    const c = clip(SECTIONS_CLIP);
    // Just after each section starts, it is on its way and the next one hasn't started
    for (let i = 0; i < SECTIONS.length; i++) {
      const t = c.at + (i * step.sections) / 1000 + 0.01;
      expect(at(SECTIONS_CLIP, i, t)).toBeGreaterThan(0);
      if (i > 0) expect(at(SECTIONS_CLIP, i - 1, t)).toBeGreaterThan(at(SECTIONS_CLIP, i, t));
      if (i + 1 < SECTIONS.length) expect(at(SECTIONS_CLIP, i + 1, t)).toBe(0);
    }
  });

  // Vineel (2026-11-30): the two meters' numbers roll and their bars fill; the headline amount stays still
  it('rolls Completed Spends, then Completed Bookings, with their bars, as the card comes in', () => {
    expect(NUMBERS).toEqual(['spends', 'bookings']);
    const c = clip(NUMBERS_CLIP);
    expect(c.at).toBeGreaterThanOrEqual(clip(SECTIONS_CLIP).at);
    const t = c.at + step.numbers / 1000 + 0.01; // just after Completed Bookings starts
    sample(clips, t, step);
    const counts = NUMBERS.map((_, i) => clipValue(NUMBERS_CLIP, 'count', i).get());
    expect(counts[0]).toBeGreaterThan(counts[1]);
    expect(counts[1]).toBeGreaterThan(0);
    // ...and every number ends on its value
    sample(clips, 1e6, step);
    for (let i = 0; i < NUMBERS.length; i++) expect(clipValue(NUMBERS_CLIP, 'count', i).get()).toBe(1);
  });

  // With Vineel's start times (2026-11-27) the Sections slider's far end (400 ms) would run
  // Compare 50 ms past the 5 s timeline, so this checks the tuned staggers, not the slider ends
  it('lets every staggered item finish within the timeline at the tuned staggers', () => {
    for (const [key, family] of [[BRAND_CLIP, 'brand'], [SECTIONS_CLIP, 'sections'], [NUMBERS_CLIP, 'numbers']] as const) {
      const c = clip(key);
      expect(c.at + c.duration + (FAMILY_SIZE[family] - 1) * (step[family] / 1000)).toBeLessThanOrEqual(INTRO.duration);
    }
  });

  // The floating button (Figma 3298:5553, 2026-12-05): it slides up once Compare is in, minimized, then opens on screen,
  // starting a beat before the slide has settled so the two read as one gesture
  it('brings the floating button in after the sections, then opens it, all within the timeline', () => {
    const sectionsEnd = clip(SECTIONS_CLIP).at + clip(SECTIONS_CLIP).duration + (FAMILY_SIZE.sections - 1) * (step.sections / 1000);
    const slide = clip(BUTTON_IN_CLIP);
    const expand = clip(BUTTON_OPEN_CLIP);
    expect(slide.at).toBeGreaterThanOrEqual(sectionsEnd);
    expect(expand.at).toBeGreaterThan(slide.at);
    expect(expand.at).toBeLessThan(slide.at + slide.duration);
    expect(expand.at + expand.duration).toBeLessThanOrEqual(INTRO.duration);
    // Minimized and below the screen before it, open and in place after
    sample(clips, slide.at - 0.01, step);
    expect(clipValue(BUTTON_IN_CLIP, 'opacity').get()).toBe(0);
    expect(clipValue(BUTTON_IN_CLIP, 'y').get()).toBe(72);
    expect(clipValue(BUTTON_OPEN_CLIP, 'open').get()).toBe(0);
    sample(clips, 1e6, step);
    expect(clipValue(BUTTON_IN_CLIP, 'opacity').get()).toBe(1);
    expect(clipValue(BUTTON_IN_CLIP, 'y').get()).toBe(0);
    expect(clipValue(BUTTON_OPEN_CLIP, 'open').get()).toBe(1);
  });
});
