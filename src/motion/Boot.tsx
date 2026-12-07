import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';
import { DialStore, TimelineStore, useDialTimeline } from 'dialkit';
import { computeClipState, computeStaticTimeline, type TimelineClipStatic } from 'dialkit/timeline';
import { ENTRY_GROUPS, INTRO, INTRO_ID, LOOP_CLIP, PARSED, SKELETON_OUT_CLIP, clipRestAt, clipSettledAt, clipValue, sample, trackValue } from './intro';
import { flightFrames, gemStage, placeGem } from './flight';
import { GEM, GEM_LOADER, holdStep, LOGO_STILL } from './loader';
import { gemAngle, spinAt, spinDoneAt, spinOn, spinTurns, type Spin } from './spin';
import { linker, linkingDrag, selection } from './linkedLayers';
import { skeletonOn } from './skeleton';
import { useTuning, useTuningActions, type Tuning } from './tuning';
import { currentFit, scrollerRef, useFit } from '../layout';
import { themedIcon } from '../icons';
import { PICTURES } from '../backdrop/GradientBackdrop';
import { currentTheme } from '../theme';
import { currentTier, TIER_PICTURES } from '../tier';

/**
 * The intro plays on a DialKit timeline (see intro.ts). Boot starts it once the first
 * screen's fonts and images are ready and turns the playhead into the page's state.
 */
export type Phase = 'loading' | 'entering';

type Boot = {
  phase: Phase;
  reduced: boolean;
  /** performance.now() when the top fold started entering */
  enteredAt: number;
  replay: (from?: 'intro' | 'entry') => void;
  /** Seconds in one pass of the skeleton (the Skeleton · Loop clip; the skeleton only) */
  loopPeriod: number;
};

const BootCtx = createContext<Boot | null>(null);
export const useBoot = () => {
  const b = useContext(BootCtx);
  if (!b) throw new Error('useBoot outside BootProvider');
  return b;
};

// Everything the first screen needs before the intro can play without popping in (and the logo, preload())
const CRITICAL = [
  '/assets/icons/back.svg',
  '/assets/icons/calendar-20.svg',
  '/assets/icons/chev-18-gold.svg',
  '/assets/icons/chev-20.svg',
  '/assets/icons/mycash@3x.webp',
  '/assets/icons/savings-24.svg',
];
// The gradient backdrop's picture for this theme, at the size image-set picks (GradientBackdrop.module.css), when this
// theme's backdrop is the gradient (Backdrop · Light / Dark) and no tier theme puts its wash there instead
const backdropPicture = (styles: { light: string; dark: string }) => {
  const theme = currentTheme();
  const tier = currentTier();
  const size = window.devicePixelRatio > 1 ? 1 : 0;
  // A tier theme's picture (Platinum grainy), or none for a coded wash
  if (tier !== 'live') return TIER_PICTURES[tier] ? [TIER_PICTURES[tier][theme][size]] : [];
  if (styles[theme] !== 'gradient') return [];
  return [PICTURES[theme][size]];
};
function preload({ backdrop }: Pick<Tuning, 'backdrop'>) {
  const tier = currentTier();
  // Dark mode and the Platinum tier themes draw their own copies of the icons (icons.ts)
  const icons = CRITICAL.map((src) => themedIcon(src, currentTheme(), tier));
  // The logo's still (the beam's loop plays over it once it has loaded); the gem spin draws the turning gem from its sprite
  const imgs = [...(GEM_LOADER ? [GEM.sprite] : []), LOGO_STILL, ...icons, ...backdropPicture(backdrop)].map((src) => {
    const i = new Image();
    i.src = src;
    return i.decode().catch(() => undefined);
  });
  return Promise.all([document.fonts.ready, ...imgs]);
}

const round2 = (n: number) => Math.round(n * 100) / 100;
/** The groups that enter as the skeleton fades out (Skeleton · Page enters), or with the gem (Gem hand-off · Page
 *  enters); the floating button comes in after them */
const PAGE_GROUPS = ['Brand', 'Sections', 'Numbers', 'Floating button'];

/**
 * A group of clips that follows an anchor (the skeleton's fade out, or the gem's landing). Where the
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

export function BootProvider({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion() ?? false;
  const tuning = useTuning();
  const [enteredAt, setEnteredAt] = useState(0);

  // Registers the timeline with the dock; the playhead drives everything below
  // TODO(production): DialKit's clip.current values are the scrubbable authoring preview.
  // Replace them with equivalent real Motion animations using the tuned timeline
  // timings and transitions, then remove useDialTimeline and <DialTimeline />.
  useDialTimeline('Intro', INTRO, { id: INTRO_ID, persist: true, autoplay: false });
  const flat = useSyncExternalStore(
    useCallback((cb: () => void) => DialStore.subscribe(INTRO_ID, cb), []),
    useCallback(() => DialStore.getValues(INTRO_ID), []),
  );
  const timeline = useMemo(() => computeStaticTimeline(PARSED, flat), [flat]);
  const entryAt = useMemo(
    () => Math.min(...timeline.clips.filter((c) => c.group && ENTRY_GROUPS.includes(c.group)).map((c) => c.at)),
    [timeline],
  );

  // Layers that move together: dragging a Shift-selected clip in the dock moves the whole
  // selection (Option-drag moves one alone), and the groups pinned to a moving clip come along
  // whole. Runs in the store's own notify, so the dock never draws the dragged clip on its own
  // (linkedLayers.ts).
  const pinsOn = useRef<[string, string][]>([]);
  const anchorClip = GEM_LOADER ? 'Gem flight' : SKELETON_OUT_CLIP;
  const follow = GEM_LOADER ? tuning.path.entry : tuning.skeleton.entry;
  const wait = GEM_LOADER ? tuning.path.wait : tuning.skeleton.wait;
  pinsOn.current = follow !== 'manual' ? PAGE_GROUPS.map((g) => [anchorClip, g] as [string, string]) : [];
  useEffect(() => {
    const read = () => computeStaticTimeline(PARSED, DialStore.getValues(INTRO_ID));
    const write = (updates: Record<string, number>) => DialStore.updateValues(INTRO_ID, updates);
    return DialStore.subscribe(INTRO_ID, linker(read, write, linkingDrag, selection, () => pinsOn.current));
  }, []);

  // Page enters with the skeleton's fade out: unless set to Manual, the Brand, Sections, Numbers and floating button
  // clips follow the Skeleton · Fade out clip (its start, or its end with Once it has gone, + Then wait), so moving
  // the skeleton moves the whole entry with it. Their spacing is kept, and so is the timeline's own offset from the
  // fade (the page starts coming in a moment after the skeleton starts going): see followPin above.
  // The gem spin: they follow the flight's landing (Gem hand-off · Page enters: Gem settles or Gem arrives), as on main.
  const pagePin = useRef<Pin | null>(null);
  useEffect(() => {
    if (follow === 'manual') return void (pagePin.current = null);
    const f = timeline.clips.find((c) => c.key === anchorClip);
    const page = timeline.clips.filter((c) => c.group && PAGE_GROUPS.includes(c.group));
    if (!f || !page.length) return;
    const anchor = GEM_LOADER ? (follow === 'settled' ? clipSettledAt(f) : f.at + f.duration) : follow === 'gone' ? clipSettledAt(f) : f.at;
    shiftTo(page, followPin(pagePin, follow, anchor, wait / 1000, Math.min(...page.map((c) => c.at))));
  }, [timeline, follow, wait]);

  const live = useRef({ timeline, entryAt, tuning, reduced });
  live.current = { timeline, entryAt, tuning, reduced };
  const entered = useRef(false);

  // The gem spin only. Gem spin: through the flight the gem's turn follows the playhead (so it scrubs); once the
  // timeline has ended, it goes on in real time (spinOn), in slow motion too: still by default,
  // or the slow loop (Gem spin · After it settles). At the loader's pace each turn lasts as long
  // as the Loader · Gem turn clip, so retiming the loader retimes the flight's turn with it.
  const idleRaf = useRef(0);
  const stopIdle = () => {
    cancelAnimationFrame(idleRaf.current);
    idleRaf.current = 0;
  };
  const spinOf = (): Spin => {
    const { tuning: tn, timeline: tl } = live.current;
    const turn = tl.clips.find((c) => c.key === 'Loader.Gem turn');
    return { ...tn.spin, turnTime: turn?.duration ?? 1.8 };
  };
  const spin = (f: TimelineClipStatic | undefined, time: number, ended: boolean) => {
    const { reduced: still } = live.current;
    if (!f || still) {
      stopIdle();
      spinTurns.set(0);
      return;
    }
    const sp = spinOf();
    const settle = clipSettledAt(f) - f.at;
    if (!ended) {
      stopIdle();
      spinTurns.set(spinAt(time - f.at, settle, sp));
      return;
    }
    if (idleRaf.current) return; // already looping (a resize or a dial change re-renders the end)
    const step = spinOn(time - f.at, settle, sp);
    let s = 0;
    let last = performance.now();
    spinTurns.set(step(0, sp));
    // The live site (no dials to change it): a gem whose turns are done and stays still needs no ticking
    if (import.meta.env.VITE_DIALS === '0' && sp.idle === 0 && spinDoneAt(settle, sp) <= time - f.at) return;
    const tick = (now: number) => {
      s += (now - last) / 1000 / Math.max(1, live.current.tuning.slow);
      last = now;
      spinTurns.set(step(s, spinOf()));
      idleRaf.current = requestAnimationFrame(tick);
    };
    idleRaf.current = requestAnimationFrame(tick);
  };
  useEffect(() => stopIdle, []);

  // The page at the playhead
  const render = useCallback(() => {
    const { timeline: tl, entryAt: entry, tuning: tn } = live.current;
    const { time, duration } = TimelineStore.getTransport(INTRO_ID);
    // At the end, show the settled state: springs and later staggered items finish too
    const ended = duration > 0 && time >= duration - 1e-4;
    const t = ended ? 1e6 : time;
    sample(tl.clips, t, tn.stagger);
    // Before the page enters, the skeleton is the screen (playing, or scrubbed back in the dock); a quick load and
    // Replay entry switch it off as they jump to the entry
    if (!GEM_LOADER && t < entry - 0.1) skeletonOn.set(1);
    // The flying gem hands over to the brand's own gem only once its spring has truly come
    // to rest, so it lands without a snap (the page still enters at the visual settle)
    const f = GEM_LOADER ? tl.clips.find((c) => c.key === 'Gem flight') : undefined;
    if (f) {
      const stage = t < f.at ? 0 : t < clipRestAt(f) ? 1 : 2;
      gemStage.set(stage);
      if (stage === 1) {
        const v = (p: string) => trackValue(f, p, t) ?? clipValue('Gem flight', p).get();
        placeGem(v('Travel'), v('Size'), tn.look.gemSize * currentFit().k, tn.path);
      }
    }
    if (GEM_LOADER) spin(f, time, ended);
    if (!entered.current && t >= entry) {
      entered.current = true;
      setEnteredAt(performance.now());
    } else if (entered.current && t < entry) {
      // Replay intro / entry, or scrubbing back before the entry: the sections below the
      // first screen go back to hidden and come in again with the rest of the page
      entered.current = false;
      setEnteredAt(0);
    }
  }, []);

  useEffect(() => TimelineStore.subscribe(INTRO_ID, render), [render]);
  // The flight's frames for the path editor's dots: Travel every 1/30 s, take-off to rest
  useEffect(() => {
    const f = timeline.clips.find((c) => c.key === 'Gem flight');
    if (!f) return;
    const end = clipRestAt(f);
    const travel: number[] = [];
    for (let t = f.at; t <= end + 1e-6; t += 1 / 30) travel.push(trackValue(f, 'Travel', t) ?? Number((computeClipState(f, t).current as Record<string, unknown> | undefined)?.Travel ?? 0));
    flightFrames.travel = travel;
  }, [timeline]);

  // A new phone width (or Grow with width) re-places the flying gem: it follows the zoom
  const fit = useFit();
  useLayoutEffect(render, [render, timeline, tuning.stagger, tuning.look.gemSize, tuning.path, fit]);
  useEffect(() => {
    const onResize = () => render();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [render]);

  // Playback, optionally in slow motion (the dock itself always plays at 1×)
  const slowRaf = useRef(0);
  const playFrom = useCallback((from: number) => {
    cancelAnimationFrame(slowRaf.current);
    const k = live.current.tuning.slow;
    TimelineStore.seek(INTRO_ID, from);
    if (k <= 1) return TimelineStore.play(INTRO_ID);
    let t = from;
    let last = performance.now();
    const step = (now: number) => {
      const tr = TimelineStore.getTransport(INTRO_ID);
      if (tr.playing) return; // the dock took over
      t = Math.min(tr.duration, t + (now - last) / 1000 / k);
      last = now;
      TimelineStore.seek(INTRO_ID, t);
      if (t < tr.duration) slowRaf.current = requestAnimationFrame(step);
    };
    slowRaf.current = requestAnimationFrame(step);
  }, []);

  // Playback panel · Loading = Simulate load: the skeleton as it behaves on a real load.
  // Quick loads skip it; otherwise it appears after Show skeleton after, it keeps passing (in,
  // hold, out together, in again) until loading is done and it has been up for Minimum on
  // screen, then it finishes its pass at Finish-pass speed and the timeline carries on into the
  // page. Loading = Real load passes the page's own loading (`loaded`: fonts and first-screen
  // images): the same rules, with loading done when it resolves, and (Real load at least Load
  // time) no sooner than Load time. Timed from when the script starts, since nothing (the
  // skeleton included) can show before that. It only hands over at the end of a whole pass,
  // every bone showing, so a Load time of 300 + n × the Loop clip gives exactly n passes.
  const playReal = useCallback((loaded?: Promise<unknown>) => {
    cancelAnimationFrame(slowRaf.current);
    const { timeline: tl, entryAt: entry, tuning: tn } = live.current;
    const L = tn.loading;
    const k = Math.max(1, tn.slow);
    // The skeleton's pass (Skeleton · Loop), or the gem's turn (Loader · Gem turn)
    const turnClip = GEM_LOADER ? 'Loader.Gem turn' : LOOP_CLIP;
    const turn = tl.clips.find((c) => c.key === turnClip);
    TimelineStore.pause(INTRO_ID);
    // Loaded before the skeleton was due: the page enters straight away, no skeleton
    const enter = () => {
      skeletonOn.set(0);
      playFrom(Math.max(0, entry - 0.05));
    };
    if (!turn || (!loaded && L.load <= L.showAfter)) {
      enter();
      return;
    }
    const start = performance.now();
    const shownAt = start + L.showAfter * k;
    const minLoad = start + L.load * k;
    let loadedAt = loaded ? Infinity : minLoad;
    loaded?.then(() => void (loadedAt = Math.max(performance.now(), L.hold ? minLoad : 0)));
    const turnStart = turn.at;
    const turnEnd = turn.at + turn.duration;
    const turnValue = GEM_LOADER ? clipValue(turnClip, 'turn') : clipValue(turnClip, 'loop');
    const { duration } = TimelineStore.getTransport(INTRO_ID);
    TimelineStore.seek(INTRO_ID, 0);
    let t = 0;
    let last = 0;
    let held = false; // more passes of the skeleton at the end of the Loop clip
    let released = false;
    let phase = 0;
    const step = (now: number) => {
      if (TimelineStore.getTransport(INTRO_ID).playing) return; // the dock took over
      // Real load: done before the loader was due, so it never shows
      if (loaded && !last && loadedAt <= now) {
        enter();
        return;
      }
      if (now < shownAt) {
        slowRaf.current = requestAnimationFrame(step);
        return;
      }
      const dt = last ? (now - last) / 1000 / k : 0;
      last = now;
      // Within a millisecond counts as done, so a turn that ends right as loading does flies on
      const ready = now >= loadedAt - 1 && now - shownAt >= L.minShown * k - 1;
      if (held) {
        const hold = holdStep(phase, (dt / turn.duration) * (ready ? L.finishRate : 1), ready);
        phase = hold.phase;
        if (hold.release) {
          held = false;
          released = true;
          TimelineStore.seek(INTRO_ID, t);
        } else {
          // The gem: another turn. The skeleton: past 1, the second pass and on (each starts by fading it all out)
          turnValue.set(GEM_LOADER ? phase % 1 : 1 + phase);
        }
      } else {
        const inTurn = t >= turnStart && t < turnEnd;
        t = Math.min(duration, t + dt * (ready && inTurn ? L.finishRate : 1));
        if (!released && !ready && t >= turnEnd) {
          t = turnEnd;
          held = true;
          phase = 0;
        }
        TimelineStore.seek(INTRO_ID, t);
      }
      if (t < duration) slowRaf.current = requestAnimationFrame(step);
    };
    slowRaf.current = requestAnimationFrame(step);
  }, [playFrom]);

  useEffect(() => {
    let cancelled = false;
    const loaded = preload(live.current.tuning);
    // Real load: the loader runs while the page is still loading, so it starts now
    if (!reduced && live.current.tuning.loading.mode === 'page') {
      playReal(loaded);
      return () => {
        cancelled = true;
        cancelAnimationFrame(slowRaf.current);
      };
    }
    loaded.then(() => {
      if (cancelled) return;
      // Reduced motion: no intro, the settled page straight away
      if (reduced) TimelineStore.seek(INTRO_ID, TimelineStore.getTransport(INTRO_ID).duration);
      else if (live.current.tuning.loading.mode === 'real') playReal();
      else playFrom(0);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(slowRaf.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const replay = useCallback(
    (from: 'intro' | 'entry' = 'intro') => {
      scrollerRef.current?.scrollTo({ top: 0 });
      const { loading } = live.current.tuning;
      // Replay entry is the page coming in, without the skeleton
      skeletonOn.set(from === 'intro' && !(loading.mode === 'page' && !loading.hold) ? 1 : 0);
      if (from === 'intro' && loading.mode === 'real') playReal();
      // Real load, replayed: the page is already loaded, so the loader stays for Load time
      // (or, with that off, the page enters as on a quick load)
      else if (from === 'intro' && loading.mode === 'page') {
        if (loading.hold) playReal(Promise.resolve());
        else playFrom(Math.max(0, live.current.entryAt - 0.05));
      }
      else playFrom(from === 'entry' ? Math.max(0, live.current.entryAt - 0.05) : 0);
    },
    [playFrom, playReal],
  );

  // Dev-only handle for automated checks (seek and pause the intro from a test browser)
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as Record<string, unknown>).__intro = {
      seek: (t: number) => TimelineStore.seek(INTRO_ID, t),
      pause: () => TimelineStore.pause(INTRO_ID),
      play: () => TimelineStore.play(INTRO_ID),
      transport: () => TimelineStore.getTransport(INTRO_ID),
      read: (clip: string, prop: string, i?: number) => clipValue(clip, prop, i).get(),
      values: () => DialStore.getValues(INTRO_ID),
      panel: (id: string) => DialStore.getValues(id),
      /** The gem's angle in turns (whole numbers = facing front; the gem spin) */
      angle: () => gemAngle.get(),
    };
  }, []);

  // DialKit's Playback buttons
  const actions = useTuningActions();
  useEffect(() => {
    actions.current = (path) => {
      if (path === 'Replay intro') replay('intro');
      if (path === 'Replay entry') replay('entry');
    };
    return () => {
      actions.current = null;
    };
  }, [actions, replay]);

  const phase: Phase = enteredAt ? 'entering' : 'loading';
  const loopPeriod = timeline.clips.find((c) => c.key === LOOP_CLIP)?.duration ?? 2.5;
  const value = useMemo(() => ({ phase, reduced, enteredAt, replay, loopPeriod }), [phase, reduced, enteredAt, replay, loopPeriod]);
  return <BootCtx.Provider value={value}>{children}</BootCtx.Provider>;
}
