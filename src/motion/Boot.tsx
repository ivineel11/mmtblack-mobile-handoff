import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';
import { ENTRY_GROUPS, LOOP_CLIP, clipValue, sample } from './intro';
import { holdStep, LOGO_STILL } from './loader';
import { skeletonOn } from './skeleton';
import { transport } from './timeline';
import { useTuning, useTuningActions } from './tuning';
import { scrollerRef, useFit } from '../layout';

/**
 * Plays the intro (INTRO in src/spec/motion.ts). Boot starts it once the first screen's fonts and images are ready (or,
 * on a real load, straight away, with the skeleton looping until they are) and turns the playhead into the page's
 * state. The playhead is the transport's (timeline.ts): a plain clock on the live site, DialKit's dock in the inspect
 * build.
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
  '/assets/icons/mycash-gold@4x.webp',
  '/assets/icons/savings-gold@4x.webp',
];
function preload() {
  // The logo's still (the beam's loop plays over it once it has loaded) and the first screen's icons
  const imgs = [LOGO_STILL, ...CRITICAL].map((src) => {
    const i = new Image();
    i.src = src;
    return i.decode().catch(() => undefined);
  });
  return Promise.all([document.fonts.ready, ...imgs]);
}

export function BootProvider({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion() ?? false;
  const tuning = useTuning();
  const [enteredAt, setEnteredAt] = useState(0);

  const tp = transport();
  const clips = useSyncExternalStore(tp.subscribeClips, tp.clips);
  const timeline = useMemo(() => ({ clips }), [clips]);
  const entryAt = useMemo(
    () => Math.min(...timeline.clips.filter((c) => c.group && ENTRY_GROUPS.includes(c.group)).map((c) => c.at)),
    [timeline],
  );

  const live = useRef({ timeline, entryAt, tuning, reduced });
  live.current = { timeline, entryAt, tuning, reduced };
  const entered = useRef(false);

  // The page at the playhead
  const render = useCallback(() => {
    const { timeline: tl, entryAt: entry, tuning: tn } = live.current;
    const { time, duration } = tp.getTransport();
    // At the end, show the settled state: springs and later staggered items finish too
    const ended = duration > 0 && time >= duration - 1e-4;
    const t = ended ? 1e6 : time;
    sample(tl.clips, t, tn.stagger, tp.stateAt);
    // Before the page enters, the skeleton is the screen (playing, or scrubbed back in the dock); a quick load and
    // Replay entry switch it off as they jump to the entry
    if (t < entry - 0.1) skeletonOn.set(1);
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

  useEffect(() => tp.subscribe(render), [tp, render]);
  // A new phone width (or Grow with width) re-renders the page at the playhead
  const fit = useFit();
  useLayoutEffect(render, [render, timeline, tuning.stagger, fit]);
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
    tp.seek(from);
    if (k <= 1) return tp.play();
    let t = from;
    let last = performance.now();
    const step = (now: number) => {
      const tr = tp.getTransport();
      if (tr.playing) return; // the dock took over
      t = Math.min(tr.duration, t + (now - last) / 1000 / k);
      last = now;
      tp.seek(t);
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
    // The skeleton's pass (Skeleton · Loop)
    const turnClip = LOOP_CLIP;
    const turn = tl.clips.find((c) => c.key === turnClip);
    tp.pause();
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
    const turnValue = clipValue(turnClip, 'loop');
    const { duration } = tp.getTransport();
    tp.seek(0);
    let t = 0;
    let last = 0;
    let held = false; // more passes of the skeleton at the end of the Loop clip
    let released = false;
    let phase = 0;
    const step = (now: number) => {
      if (tp.getTransport().playing) return; // the dock took over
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
          tp.seek(t);
        } else {
          // Past 1: the second pass and on (each starts by fading it all out)
          turnValue.set(1 + phase);
        }
      } else {
        const inTurn = t >= turnStart && t < turnEnd;
        t = Math.min(duration, t + dt * (ready && inTurn ? L.finishRate : 1));
        if (!released && !ready && t >= turnEnd) {
          t = turnEnd;
          held = true;
          phase = 0;
        }
        tp.seek(t);
      }
      if (t < duration) slowRaf.current = requestAnimationFrame(step);
    };
    slowRaf.current = requestAnimationFrame(step);
  }, [playFrom]);

  useEffect(() => {
    let cancelled = false;
    const loaded = preload();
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
      if (reduced) tp.seek(tp.getTransport().duration);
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
    const w = window as unknown as Record<string, Record<string, unknown> | undefined>;
    w.__intro = {
      ...w.__intro,
      seek: (t: number) => tp.seek(t),
      pause: () => tp.pause(),
      play: () => tp.play(),
      transport: () => tp.getTransport(),
      read: (clip: string, prop: string, i?: number) => clipValue(clip, prop, i).get(),
    };
  }, [tp]);

  // The inspect build's Playback buttons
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
