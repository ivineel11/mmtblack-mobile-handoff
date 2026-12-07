import type { TimelineConfig } from 'dialkit';
import { parseTimelineConfig, type TimelineClipStatic } from 'dialkit/timeline';
import { INTRO, type IntroClip } from '../spec/motion';

/** Inspect build only: INTRO (src/spec/motion.ts) as DialKit's timeline config, for the dock */

type Range = [number, number, number, number];
/** The dock's editor range for each property: [value, min, max, step] */
function range(group: string, prop: string, v: number): Range {
  if (prop === 'opacity') return [v, 0, 1, 0.01];
  if (prop === 'y') return group === 'Floating button' ? [v, 0, 120, 1] : [v, 0, 80, 1];
  if (prop === 'blur') return [v, 0, 24, 1];
  if (prop === 'scale') return [v, 0.5, 1.5, 0.005];
  return [v, 0, 1, 0.01];
}

/** INTRO as a DialKit timeline config */
export function timelineConfig(intro: Record<string, unknown>) {
  const config: Record<string, unknown> = {};
  for (const [group, node] of Object.entries(intro)) {
    if (typeof node !== 'object' || node === null) {
      config[group] = node;
      continue;
    }
    config[group] = Object.fromEntries(
      Object.entries(node as Record<string, IntroClip>).map(([name, c]) => {
        const props = (values: Record<string, number>) => Object.fromEntries(Object.entries(values).map(([p, v]) => [p, range(group, p, v)]));
        return [name, { at: c.at, duration: c.duration, from: props(c.from), to: props(c.to), transition: { type: 'easing', duration: c.duration, ease: c.curve } }];
      }),
    );
  }
  return config as TimelineConfig;
}

export const TIMELINE = timelineConfig(INTRO);
/** The intro's timeline, saved in the browser under this id. Never change it as part of a fix */
export const INTRO_ID = 'mmtblack-mobile:intro:v1';
export const PARSED = parseTimelineConfig(TIMELINE);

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
