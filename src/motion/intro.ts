import { motionValue, type MotionValue } from 'motion/react';
import { INTRO } from '../spec/motion';
import { CLIPS, clipState, type Clip } from './timeline';

/**
 * The intro's clips as the page uses them: one Motion value per clip property, set from the playhead (Boot.tsx), so
 * the page never re-renders per frame. The timing itself is INTRO in src/spec/motion.ts: the skeleton while the page
 * loads, then the first screen's entry (the logo, the member's name, tier and validity one after another, then the
 * five sections one by one, each in one piece), then the floating button.
 */

export { INTRO };

/** Groups that enter with the page (the first screen) */
export const ENTRY_GROUPS = ['Brand', 'Sections'];

/** The brand lines and the sections, in the order they enter. The logo ('gem') is the brand's first line */
export const BRAND_LINES: readonly string[] = ['gem', 'name', 'tier', 'validity'];
/** Where the name sits in the brand cascade: after the logo */
export const BRAND_TEXT_FROM = 1;
export const SECTIONS = ['spend', 'earnings', 'benefits', 'about', 'compare'] as const;

/** The numbers that roll and the bars that fill with them, top to bottom in the Spend details card */
export const NUMBERS = ['spends', 'bookings'] as const;

/** Clips that play once per item, each item later by STAGGER's step */
export type Family = 'brand' | 'sections' | 'numbers';
export const BRAND_CLIP = 'Brand.Gem, name, tier, validity';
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

const values = new Map<string, MotionValue<number>>();
const filters = new Map<string, MotionValue<string>>();
const id = (clip: string, i?: number) => (i === undefined ? clip : `${clip}#${i}`);

function initial(clip: string, prop: string): number {
  const c = CLIPS.find((x) => x.key === clip);
  const v = c ? clipState(c, 0)[prop] : undefined;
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

const PROPS = new Map<string, string[]>(CLIPS.map((c) => [c.key, Object.keys(c.from)]));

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
 * px: the page's zoom grows them with everything else, so the spec's values stay as tuned at 360.
 * Staggered clips play once per item, each item later by the stagger step (ms).
 */
export function sample<C extends Pick<Clip, 'key' | 'at' | 'end'>>(
  clips: C[],
  t: number,
  stagger: Record<Family, number>,
  stateAt: (c: C, t: number) => Record<string, unknown> | undefined = clipState as never,
) {
  for (const c of clips) {
    const family = FAMILIES[c.key];
    const n = family ? FAMILY_SIZE[family] : 1;
    const step = family ? stagger[family] / 1000 : 0;
    for (let i = 0; i < n; i++) {
      const clip = i === 0 ? c : { ...c, at: c.at + i * step, end: c.end + i * step };
      const current = stateAt(clip, t);
      if (!current) continue;
      for (const [prop, v] of Object.entries(current)) {
        if (typeof v === 'number') clipValue(c.key, prop, family ? i : undefined).set(v);
      }
    }
  }
}
