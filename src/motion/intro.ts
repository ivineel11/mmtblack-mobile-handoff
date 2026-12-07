import { motionValue, type MotionValue } from 'motion/react';
import type { TimelineConfig, TransitionConfig } from 'dialkit';
import { computeClipState, computeStaticTimeline, parseTimelineConfig, type TimelineClipStatic } from 'dialkit/timeline';
import { GEM_LOADER } from './loader';

/**
 * The intro as one DialKit timeline: the loader while the page loads, then the first screen's entry. Every clip can be
 * moved, stretched and re-curved in the timeline dock; the page reads each clip's value at the playhead, so scrubbing
 * shows exactly that moment. Times are in seconds from the moment the loader appears.
 *
 * Two loaders, one of them playing (loader.ts: the logo picks it, ?logo= or Playback · Logo), each its own timeline:
 *
 * - The skeleton (Vineel, 2026-12-06, after his "Skeleton Screen Loop" render), the default: grey bones where the
 *   first screen's text, chips, bars and cards will be, fading in one by one top to bottom, holding, then all fading
 *   out together and cascading in again for as long as the page loads. Once it has loaded the skeleton fades out and
 *   the page enters (Vineel's tuned stagger intro, 2026-11-27): the gem, the member's name, tier and validity one
 *   after another, then the five sections one by one, each in one piece. The gem is the first line of the brand cascade.
 * - The gem spin, live until 2026-12-06: Vineel's tuned mobile loader (2026-11-26), the gem turning in the middle of
 *   the screen, then flying up to the top of the page along its arc as the name, tier and validity come in.
 */

type Bezier = [number, number, number, number];
type Range = [number, number, number, number];
// Curves from Emil Kowalski's animation rules: a strong ease-out for anything entering,
// a strong ease-in-out for things moving on screen, linear for constant motion.
const OUT: Bezier = [0.23, 1, 0.32, 1];
const IN_OUT: Bezier = [0.77, 0, 0.175, 1];
const LINEAR: Bezier = [0, 0, 1, 1];
const ease = (duration: number, curve: Bezier = OUT): TransitionConfig => ({ type: 'easing', duration, ease: curve });

// Editor ranges for each property: [value, min, max, step]
const opacity = (v: number): Range => [v, 0, 1, 0.01];
const rise = (v: number): Range => [v, 0, 80, 1];
const blur = (v: number): Range => [v, 0, 24, 1];
const scale = (v: number): Range => [v, 0.5, 1.5, 0.005];
const unit = (v: number): Range => [v, 0, 1, 0.01];

/** Fade + rise + blur in, the shared shape of most entry clips */
const enterClip = (at: number, duration: number, y: number, b: number) => ({
  at,
  duration,
  from: { opacity: opacity(0), y: rise(y), blur: blur(b) },
  to: { opacity: opacity(1), y: rise(0), blur: blur(0) },
  transition: ease(duration),
});

// The page enters once the skeleton has gone (Skeleton · Page enters pins Brand, Sections, Numbers and the floating
// button to the Fade out clip, keeping their offsets). Times from here on: Vineel's tuning (pasted 2026-12-06, a 2.5 s
// Loop with the Skeleton panel's 50 ms stagger, which fits the first screen's 24 bones without squeezing).

export const INTRO_SKELETON = {
  duration: 7.5,
  // The backdrop is there from the start, behind the skeleton (Vineel, 2026-11-29, then behind the turning gem)
  Backdrop: {
    'Fade in': { at: 0, duration: 0.8, from: { opacity: opacity(0) }, to: { opacity: opacity(1) }, transition: ease(0.8) },
  },
  // Loop: one pass of the skeleton, 0 → 1 (linear: the bones' own timing is the Skeleton panel's, inside the pass).
  // While the page is still loading it repeats (Boot.tsx), each repeat fading every bone out together and cascading
  // them in again, as Vineel's render does; it only hands over at the end of a pass, with every bone showing. Fade
  // out: the whole skeleton goes as the page comes in, a quick ease out (an exit, Emil Kowalski's rules).
  Skeleton: {
    Loop: { at: 0, duration: 2.5, from: { loop: unit(0) }, to: { loop: unit(1) }, transition: ease(2.5, LINEAR) },
    'Fade out': { at: 2.51, duration: 0.05, from: { opacity: opacity(1) }, to: { opacity: opacity(0) }, transition: ease(0.05) },
  },
  // The new intro (Vineel, 2026-11-27): the gem (since the skeleton, 2026-12-06; before, it flew in from the loader),
  // the name, the tier and the validity come in one after another with a blur (Stagger · Brand lines), then the sections one by one, each in one
  // piece with nothing inside it animating (Stagger · Sections): Spend details (the progress
  // card), Earnings and Savings, Your Membership Benefits, About MMTBLACK and Compare Tier
  // Benefits (Vineel chose to have the last two join the cascade too). One bar each in the dock: it
  // times and shapes the first item, the later ones follow by the Stagger step.
  Brand: {
    'Gem, name, tier, validity': enterClip(2.56, 0.4, 16, 4),
  },
  Sections: {
    'Spend → Compare': enterClip(3.01, 0.5, 50, 4),
  },
  // The only motion inside a section (Vineel, 2026-11-30): Completed Spends, then Completed
  // Bookings (Stagger · Numbers), each number rolling up to its value while its bar fills, as the
  // Spend details card comes in. One clip drives both, so the bar and the number land together:
  // the spends rail fills to 46.8%, and each booking segment fills as the digit passes it (1, 2,
  // 3). The headline amount stays still. Numbers · Style: roll or count; Roll up off: no motion.
  Numbers: {
    'Spends, bookings': { at: 3.01, duration: 1, from: { count: unit(0) }, to: { count: unit(1) }, transition: ease(1) },
  },
  // The floating button (Figma 3298:5553, Vineel, 2026-12-05): once Compare is in, it slides up from below the screen
  // minimized (the 40 x 40 arrow circle, 3259:20804) and then opens on screen to Explore New Benefits (3259:20363). Slide
  // in enters, so it eases out; Expand moves on screen, so it eases in-out (Emil Kowalski's rules). 72 px takes it
  // below the screen's edge for the 32 px pill it was built for (now 40 tall: its top starts 8 px inside the edge, still
  // faded out). Expand: 0 = minimized, 1 = open.
  'Floating button': {
    'Slide in': {
      at: 4.36,
      duration: 0.5,
      from: { opacity: opacity(0), y: [72, 0, 120, 1] as Range },
      to: { opacity: opacity(1), y: [0, 0, 120, 1] as Range },
      transition: ease(0.5),
    },
    // Starts a beat before the slide has settled, so the two read as one gesture (Emil Kowalski's choreography)
    Expand: { at: 4.76, duration: 0.4, from: { open: unit(0) }, to: { open: unit(1) }, transition: ease(0.4, IN_OUT) },
  },
} satisfies TimelineConfig;

// ── The gem spin (live until 2026-12-06, now ?logo=gold) ───────────────────────────────
// Main's timeline as it was, Vineel's tuning: the loader (Vineel, 2026-11-26), then (trial, 2026-11-27) once the gem
// lands, the brand lines and then the sections enter, each section in one piece, all five in one cascade: a 0.5 s
// flight, brand lines rising 16 px from 2.6 s, sections rising 50 px from 2.95 s, the numbers rolling over 1 s from
// 2.95 s. Each track of Gem flight runs 0 → 1: 0 = the loader, 1 = the brand gem at the top of the page.

const FLIGHT = 2.15;

export const INTRO_GEM = {
  duration: 5.5,
  // The backdrop is there from the start, behind the turning gem (Vineel, 2026-11-29, after trying it with the flight)
  Backdrop: {
    'Fade in': { at: 0, duration: 0.8, from: { opacity: opacity(0) }, to: { opacity: opacity(1) }, transition: ease(0.8) },
  },
  Loader: {
    'Gem in': {
      at: 0,
      duration: 0.4,
      from: { opacity: opacity(0), scale: scale(0.95), blur: blur(4) },
      to: { opacity: opacity(1), scale: scale(1), blur: blur(0) },
      transition: ease(0.4),
    },
    // 0 = rest, 1 = a full 360° turn back to rest (the Blender render's own easing, so linear)
    'Gem turn': { at: 0.25, duration: 1.8, from: { turn: unit(0) }, to: { turn: unit(1) }, transition: ease(1.8, LINEAR) },
  },
  // Each track runs 0 → 1: 0 = the loader, 1 = the brand gem at the top of the page. Travel
  // moves the gem along the path set in the panel's Gem hand-off (its spring, as long as the
  // clip, gives the landing overshoot); Size grows or shrinks it from the loader's size to
  // the brand gem's.
  'Gem flight': {
    at: FLIGHT,
    props: {
      Travel: { from: 0, to: 1, duration: 0.5, transition: { type: 'spring', bounce: 0.15 } },
      Size: { from: 0, to: 1, duration: 0.5, transition: ease(0.5, IN_OUT) },
    },
  },
  // The new intro (Vineel, 2026-11-27): the name, the tier and the validity come in one after
  // another with a blur (Stagger · Brand lines), then the sections one by one, each in one
  // piece with nothing inside it animating (Stagger · Sections): Spend details (the progress
  // card), Earnings and Savings, Your Membership Benefits, About MMTBLACK and Compare Tier
  // Benefits (Vineel chose to have the last two join the cascade too). One bar each in the dock: it
  // times and shapes the first item, the later ones follow by the Stagger step.
  Brand: {
    'Name, tier, validity': enterClip(2.6, 0.4, 16, 4),
  },
  Sections: {
    'Spend → Compare': enterClip(2.95, 0.5, 50, 4),
  },
  // The only motion inside a section (Vineel, 2026-11-30): Completed Spends, then Completed
  // Bookings (Stagger · Numbers), each number rolling up to its value while its bar fills, as the
  // Spend details card comes in. One clip drives both, so the bar and the number land together:
  // the spends rail fills to 46.8%, and each booking segment fills as the digit passes it (1, 2,
  // 3). The headline amount stays still. Numbers · Style: roll or count; Roll up off: no motion.
  Numbers: {
    'Spends, bookings': { at: 2.95, duration: 1, from: { count: unit(0) }, to: { count: unit(1) }, transition: ease(1) },
  },
  // The floating button (Figma 3298:5553, Vineel, 2026-12-05): once Compare is in, it slides up from below the screen
  // minimized (the 40 x 40 arrow circle, 3259:20804) and then opens on screen to Explore New Benefits (3259:20363). Slide
  // in enters, so it eases out; Expand moves on screen, so it eases in-out (Emil Kowalski's rules). 72 px takes it
  // below the screen's edge for the 32 px pill it was built for (now 40 tall: its top starts 8 px inside the edge, still
  // faded out). Expand: 0 = minimized, 1 = open.
  'Floating button': {
    'Slide in': {
      at: 4.3,
      duration: 0.5,
      from: { opacity: opacity(0), y: [72, 0, 120, 1] as Range },
      to: { opacity: opacity(1), y: [0, 0, 120, 1] as Range },
      transition: ease(0.5),
    },
    // Starts a beat before the slide has settled, so the two read as one gesture (Emil Kowalski's choreography)
    Expand: { at: 4.7, duration: 0.4, from: { open: unit(0) }, to: { open: unit(1) }, transition: ease(0.4, IN_OUT) },
  },
} satisfies TimelineConfig;

/** The timeline playing: the loader chosen (loader.ts). Each keeps its own saved tuning (the skeleton under the id the
 *  intro has always had, the gem spin under its own since it came back as an option, 2026-12-06) */
export const INTRO: typeof INTRO_SKELETON | typeof INTRO_GEM = GEM_LOADER ? INTRO_GEM : INTRO_SKELETON;
export const INTRO_ID = GEM_LOADER ? 'mmtblack-mobile:intro-gem:v1' : 'mmtblack-mobile:intro:v1';
export const PARSED = parseTimelineConfig(INTRO);

/** Groups that enter with the page (the first screen) */
export const ENTRY_GROUPS = ['Brand', 'Sections'];

/** The brand lines and the sections, in the order they enter. With the skeleton the gem is the brand's first line;
 *  with the gem spin it flies in on its own (Gem flight) */
export const BRAND_LINES: readonly string[] = GEM_LOADER ? ['name', 'tier', 'validity'] : ['gem', 'name', 'tier', 'validity'];
/** Where the name (or in dark, the tier line) sits in the brand cascade: after the gem with the skeleton */
export const BRAND_TEXT_FROM = GEM_LOADER ? 0 : 1;
export const SECTIONS = ['spend', 'earnings', 'benefits', 'about', 'compare'] as const;

/** Clips that play once per item, each item later by the Stagger panel's step */
/** The numbers that roll and the bars that fill with them, top to bottom in the Spend details card */
export const NUMBERS = ['spends', 'bookings'] as const;

export type Family = 'brand' | 'sections' | 'numbers';
export const BRAND_CLIP = GEM_LOADER ? 'Brand.Name, tier, validity' : 'Brand.Gem, name, tier, validity';
export const LOOP_CLIP = 'Skeleton.Loop';
export const SKELETON_OUT_CLIP = 'Skeleton.Fade out';
export const SECTIONS_CLIP = 'Sections.Spend → Compare';
export const NUMBERS_CLIP = 'Numbers.Spends, bookings';
export const BUTTON_IN_CLIP = 'Floating button.Slide in';
export const BUTTON_OPEN_CLIP = 'Floating button.Expand';
export const FAMILIES: Record<string, Family> = {
  [BRAND_CLIP]: 'brand',
  [SECTIONS_CLIP]: 'sections',
  [NUMBERS_CLIP]: 'numbers',
};
export const FAMILY_SIZE: Record<Family, number> = {
  brand: BRAND_LINES.length,
  sections: SECTIONS.length,
  numbers: NUMBERS.length,
};

// ── Values at the playhead, as Motion values (no React render per frame) ──────────────

const DEFAULT_CLIPS = computeStaticTimeline(PARSED, {}).clips;
const values = new Map<string, MotionValue<number>>();
const filters = new Map<string, MotionValue<string>>();
const id = (clip: string, i?: number) => (i === undefined ? clip : `${clip}#${i}`);

function initial(clip: string, prop: string): number {
  const c = DEFAULT_CLIPS.find((x) => x.key === clip);
  const v = c ? (computeClipState(c, 0).current as Record<string, unknown> | undefined)?.[prop] : undefined;
  return typeof v === 'number' ? v : 0;
}

/** A clip property at the playhead (item i for staggered clips) */
export function clipValue(clip: string, prop: string, i?: number): MotionValue<number> {
  const k = `${id(clip, i)}|${prop}`;
  let v = values.get(k);
  if (!v) {
    v = motionValue(initial(clip, prop));
    values.set(k, v);
  }
  return v;
}

/** blur(px) → a CSS filter, 'none' once sharp so text stays crisp */
export function clipFilter(clip: string, i?: number): MotionValue<string> {
  const k = id(clip, i);
  let f = filters.get(k);
  if (!f) {
    const b = clipValue(clip, 'blur', i);
    const css = (px: number) => (px > 0.05 ? `blur(${px}px)` : 'none');
    const mv = motionValue(css(b.get()));
    b.on('change', (px) => mv.set(css(px)));
    filters.set(k, mv);
    f = mv;
  }
  return f;
}

const PROPS = new Map<string, string[]>(
  PARSED.clips.map((c) => {
    const [group, child] = c.key.includes('.') ? c.key.split('.') : [c.key, undefined];
    const node = (child ? (INTRO as Record<string, any>)[group][child] : (INTRO as Record<string, any>)[group]) as { from?: object; props?: object };
    return [c.key, Object.keys(node.from ?? node.props ?? {})];
  }),
);

/** Motion `style` for a clip: opacity, y, scale and blur as they sit at the playhead */
export function clipStyle(clip: string, i?: number) {
  const props = PROPS.get(clip) ?? [];
  const style: Record<string, MotionValue<number> | MotionValue<string>> = {};
  if (props.includes('opacity')) style.opacity = clipValue(clip, 'opacity', i);
  if (props.includes('y')) style.y = clipValue(clip, 'y', i);
  if (props.includes('scale')) style.scale = clipValue(clip, 'scale', i);
  if (props.includes('blur')) style.filter = clipFilter(clip, i);
  if (props.includes('draw')) style.scaleX = clipValue(clip, 'draw', i);
  return style;
}

/**
 * Writes every clip's state at time t into the Motion values. Rise (y) and blur are content
 * px: the page's zoom grows them with everything else, so the timeline's values (the DialKit
 * defaults) stay as tuned at 360.
 */
export function sample(clips: TimelineClipStatic[], t: number, stagger: Record<Family, number>) {
  for (const c of clips) {
    const family = FAMILIES[c.key];
    const n = family ? FAMILY_SIZE[family] : 1;
    const step = family ? stagger[family] / 1000 : 0;
    for (let i = 0; i < n; i++) {
      const clip = i === 0 ? c : { ...c, at: c.at + i * step, end: c.end + i * step };
      const current = computeClipState(clip, t).current as Record<string, unknown> | undefined;
      if (!current) continue;
      for (const [prop, v] of Object.entries(current)) {
        if (typeof v === 'number') clipValue(c.key, prop, family ? i : undefined).set(v);
      }
    }
  }
}
/** When a clip (including any spring's settle) has finished moving */
export function clipSettledAt(c: TimelineClipStatic) {
  let end = c.at + c.duration;
  for (const track of c.tracks) {
    let t = c.at + track.delay;
    for (const step of track.steps) t += Math.max(step.duration, step.curve.settle ?? 0);
    end = Math.max(end, t);
  }
  return end;
}

// ── Springs run to true rest ──────────────────────────────────────────────────────────
// DialKit ends a spring at its "settle" time, when the swing is down to 0.5% of the move.
// Over the gem's ~1000 px flight that is still ~5 px, so the gem snapped into place as the
// spring was cut. Tracks that need to land exactly are run here until the swing is 1/4000
// of the move (a quarter of a pixel), with the same spring maths as DialKit.
type SpringParams = { stiffness: number; damping: number; mass: number };
const REST = Math.log(4000);

function springProgress(t: number, { stiffness, damping, mass }: SpringParams) {
  if (t <= 0) return 0;
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 0.9999) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  }
  if (zeta < 1.0001) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  const wd = w0 * Math.sqrt(zeta * zeta - 1);
  const r1 = -zeta * w0 + wd;
  const r2 = -zeta * w0 - wd;
  return 1 + (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r1 - r2);
}

function restTime(sp: SpringParams) {
  const w0 = Math.sqrt(sp.stiffness / sp.mass);
  const zeta = sp.damping / (2 * Math.sqrt(sp.stiffness * sp.mass));
  const decay = zeta >= 1 ? zeta * w0 - w0 * Math.sqrt(Math.max(0, zeta * zeta - 1)) : zeta * w0;
  return Math.min(10, REST / Math.max(decay, 1e-6));
}

/** A props track's value at time t, its spring run to true rest (undefined if not a one-step spring) */
export function trackValue(c: TimelineClipStatic, prop: string, t: number): number | undefined {
  const track = c.tracks.find((tr) => tr.prop === prop);
  const step = track?.steps[0];
  if (!track || !step || track.steps.length !== 1 || !step.curve.spring) return undefined;
  const from = step.start[prop];
  const to = step.to[prop];
  if (typeof from !== 'number' || typeof to !== 'number') return undefined;
  const e = t - c.at - track.delay - step.offset;
  if (e <= 0) return from;
  if (e >= restTime(step.curve.spring)) return to;
  return from + (to - from) * springProgress(e, step.curve.spring);
}

/** When every spring in a clip has truly come to rest (never before DialKit's settle) */
export function clipRestAt(c: TimelineClipStatic) {
  let end = clipSettledAt(c);
  for (const track of c.tracks) {
    for (const step of track.steps) {
      if (step.curve.spring) end = Math.max(end, c.at + track.delay + step.offset + restTime(step.curve.spring));
    }
  }
  return end;
}
