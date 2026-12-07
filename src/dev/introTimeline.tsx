import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { DialStore, TimelineStore, useDialTimeline } from 'dialkit';
import { computeClipState, computeStaticTimeline, type TimelineClipStatic } from 'dialkit/timeline';
import { SKELETON_OUT_CLIP, clipValue } from '../motion/intro';
import type { Clip, Transport } from '../motion/timeline';
import { useTuning } from '../motion/tuning';
import { INTRO_ID, PARSED, TIMELINE, clipSettledAt } from './introConfig';
import { linker, linkingDrag, selection } from './linkedLayers';

export { INTRO_ID, PARSED, TIMELINE, clipSettledAt };

/**
 * Inspect build only: the intro on DialKit's timeline dock, where every clip can be moved, stretched, re-curved and
 * scrubbed. It starts from INTRO in src/spec/motion.ts; the page plays whatever the dock holds.
 */

const read = () => computeStaticTimeline(PARSED, DialStore.getValues(INTRO_ID) ?? {});
const asClip = (c: TimelineClipStatic) => c as unknown as Clip;
const asStatic = (c: Clip) => c as unknown as TimelineClipStatic;

/** The page's transport, played by DialKit's timeline (so the dock and the page share one playhead) */
export function dialTransport(): Transport {
  let clips = read().clips.map(asClip);
  let flat = DialStore.getValues(INTRO_ID);
  const refresh = () => {
    const next = DialStore.getValues(INTRO_ID);
    if (next !== flat) {
      flat = next;
      clips = read().clips.map(asClip);
    }
  };
  return {
    getTransport: () => TimelineStore.getTransport(INTRO_ID),
    seek: (t) => TimelineStore.seek(INTRO_ID, t),
    play: () => TimelineStore.play(INTRO_ID),
    pause: () => TimelineStore.pause(INTRO_ID),
    subscribe: (cb) => TimelineStore.subscribe(INTRO_ID, cb),
    clips: () => (refresh(), clips),
    subscribeClips: (cb) => DialStore.subscribe(INTRO_ID, cb),
    stateAt: (c, t) => computeClipState(asStatic(c), t).current as Record<string, number> | undefined,
    settledAt: (c) => clipSettledAt(asStatic(c)),
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;
/** The groups that enter as the skeleton fades out (Skeleton · Page enters); the floating button comes in after them */
const PAGE_GROUPS = ['Brand', 'Sections', 'Numbers', 'Floating button'];

/**
 * A group of clips that follows an anchor (the skeleton's fade out). Where the
 * group starts relative to anchor + gap is kept as the timeline has it, so tuned timings
 * survive a reload; it changes only when the clips themselves are moved. The gap dial moves
 * the group by as much as the dial moves; switching the mode snaps it to the new anchor + gap.
 */
type Pin = { mode: string; anchor: number; gap: number; offset: number };
function followPin(pin: { current: Pin | null }, mode: string, anchor: number, gap: number, first: number) {
  const prev = pin.current;
  let offset: number;
  if (!prev) offset = first - anchor - gap; // page load (or leaving Manual): keep the timeline as it is
  else if (prev.mode !== mode) offset = 0; // the mode changed: snap to the new anchor
  else if (Math.abs(prev.anchor - anchor) < 1e-6 && prev.gap === gap) offset = first - anchor - gap; // the clips were moved by hand
  else offset = prev.offset; // the anchor or the gap moved: follow it
  pin.current = { mode, anchor, gap, offset };
  return round2(anchor + gap + offset);
}
/** Moves a group of clips so the earliest starts at `target`, keeping their spacing */
function shiftTo(clips: TimelineClipStatic[], target: number) {
  const delta = target - Math.min(...clips.map((c) => c.at));
  if (Math.abs(delta) < 0.006) return;
  DialStore.updateValues(INTRO_ID, Object.fromEntries(clips.map((c) => [`${c.key}.at`, round2(c.at + delta)])));
}

/** Registers the intro with the dock, and keeps the page's clips pinned to the skeleton as they are moved there */
export function InspectTimeline() {
  useDialTimeline('Intro', TIMELINE, { id: INTRO_ID, persist: true, autoplay: false });
  const tuning = useTuning();

  // Layers that move together: dragging a Shift-selected clip in the dock moves the whole
  // selection (Option-drag moves one alone), and the groups pinned to a moving clip come along
  // whole. Runs in the store's own notify, so the dock never draws the dragged clip on its own
  // (linkedLayers.ts).
  const pinsOn = useRef<[string, string][]>([]);
  const follow = tuning.skeleton.entry;
  const wait = tuning.skeleton.wait;
  pinsOn.current = follow !== 'manual' ? PAGE_GROUPS.map((g) => [SKELETON_OUT_CLIP, g] as [string, string]) : [];
  useEffect(() => {
    const write = (updates: Record<string, number>) => DialStore.updateValues(INTRO_ID, updates);
    return DialStore.subscribe(INTRO_ID, linker(read, write, linkingDrag, selection, () => pinsOn.current));
  }, []);

  // Page enters with the skeleton's fade out: unless set to Manual, the Brand, Sections, Numbers and floating button
  // clips follow the Skeleton · Fade out clip (its start, or its end with Once it has gone, + Then wait), so moving
  // the skeleton moves the whole entry with it. Their spacing is kept, and so is the timeline's own offset from the
  // fade (the page starts coming in a moment after the skeleton starts going): see followPin above.
  const pagePin = useRef<Pin | null>(null);
  const flat = useSyncExternalStore(
    useCallback((cb: () => void) => DialStore.subscribe(INTRO_ID, cb), []),
    useCallback(() => DialStore.getValues(INTRO_ID), []),
  );
  const timeline = useMemo(() => computeStaticTimeline(PARSED, flat ?? {}), [flat]);
  useEffect(() => {
    if (follow === 'manual') return void (pagePin.current = null);
    const f = timeline.clips.find((c) => c.key === SKELETON_OUT_CLIP);
    const page = timeline.clips.filter((c) => c.group && PAGE_GROUPS.includes(c.group));
    if (!f || !page.length) return;
    const anchor = follow === 'gone' ? clipSettledAt(f) : f.at;
    shiftTo(page, followPin(pagePin, follow, anchor, wait / 1000, Math.min(...page.map((c) => c.at))));
  }, [timeline, follow, wait]);

  // Dev handle for automated checks: the panels' values beside the intro's playhead
  useEffect(() => {
    const w = window as unknown as Record<string, Record<string, unknown> | undefined>;
    w.__intro = {
      ...w.__intro,
      read: (clip: string, prop: string, i?: number) => clipValue(clip, prop, i).get(),
      values: () => DialStore.getValues(INTRO_ID),
      panel: (id: string) => DialStore.getValues(id),
      panels: () => DialStore.getPanels().map((p) => ({ id: p.id, name: p.name, values: DialStore.getValues(p.id) })),
    };
  }, []);

  return null;
}
