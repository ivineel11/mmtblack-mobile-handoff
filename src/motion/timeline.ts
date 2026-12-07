import { cubicBezier } from 'motion/react';
import { INTRO, type IntroClip } from '../spec/motion';

/**
 * Plays the intro (src/spec/motion.ts, INTRO) with plain Motion maths: no DialKit.
 *
 * A clip holds its `from` values until `at`, moves to its `to` values on its curve until `at + duration`, then holds
 * them. The transport is a small clock (play, pause, seek) that Boot.tsx drives; the inspect build swaps in DialKit's
 * timeline dock instead (src/dev/introTimeline.tsx), so the intro can be scrubbed and re-timed there.
 */

export type Clip = {
  /** 'Group.Name', as in INTRO */
  key: string;
  group: string;
  at: number;
  duration: number;
  end: number;
  from: Record<string, number>;
  to: Record<string, number>;
  curve: IntroClip['curve'];
};

/** INTRO as a flat list of clips */
export function clipsOf(intro: Record<string, unknown>): Clip[] {
  const clips: Clip[] = [];
  for (const [group, node] of Object.entries(intro)) {
    if (typeof node !== 'object' || node === null) continue;
    for (const [name, c] of Object.entries(node as Record<string, IntroClip>)) {
      clips.push({ key: `${group}.${name}`, group, at: c.at, duration: c.duration, end: c.at + c.duration, from: c.from, to: c.to, curve: c.curve });
    }
  }
  return clips;
}

export const CLIPS = clipsOf(INTRO);
export const DURATION = INTRO.duration;

const curves = new Map<string, (p: number) => number>();
function curveOf(b: Clip['curve']) {
  const k = b.join(',');
  let f = curves.get(k);
  if (!f) {
    f = b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 1 ? (p: number) => p : cubicBezier(...b);
    curves.set(k, f);
  }
  return f;
}

/** A clip's values at time t (seconds) */
export function clipState(c: Pick<Clip, 'at' | 'duration' | 'from' | 'to' | 'curve'>, t: number): Record<string, number> {
  const p = c.duration > 0 ? Math.min(1, Math.max(0, (t - c.at) / c.duration)) : t >= c.at ? 1 : 0;
  if (p <= 0) return { ...c.from };
  if (p >= 1) return { ...c.to };
  const e = curveOf(c.curve)(p);
  const out: Record<string, number> = {};
  for (const k of Object.keys(c.from)) out[k] = c.from[k] + (c.to[k] - c.from[k]) * e;
  return out;
}

/** When a clip has finished moving */
export const settledAt = (c: Pick<Clip, 'at' | 'duration'>) => c.at + c.duration;

// ── The transport ───────────────────────────────────────────────────────────────────────────────────────────────────

/** What Boot.tsx needs to play the intro: a playhead, its clips, and a way to hear about changes to either */
export type Transport = {
  getTransport(): { time: number; duration: number; playing: boolean };
  seek(t: number): void;
  play(): void;
  pause(): void;
  /** Called whenever the playhead moves */
  subscribe(cb: () => void): () => void;
  /** The clips as they stand (they only change in the inspect build, when re-timed in the dock) */
  clips(): Clip[];
  subscribeClips(cb: () => void): () => void;
  /** A clip's values at time t */
  stateAt(c: Clip, t: number): Record<string, number> | undefined;
  /** When a clip has finished moving */
  settledAt(c: Clip): number;
};

/** The live transport: a requestAnimationFrame clock over INTRO */
export function clock(clips: Clip[] = CLIPS, duration = DURATION): Transport {
  let time = 0;
  let playing = false;
  let raf = 0;
  let last = 0;
  const subs = new Set<() => void>();
  const notify = () => subs.forEach((cb) => cb());
  const tick = (now: number) => {
    time = Math.min(duration, time + (now - last) / 1000);
    last = now;
    if (time >= duration) playing = false;
    notify();
    if (playing) raf = requestAnimationFrame(tick);
  };
  return {
    getTransport: () => ({ time, duration, playing }),
    seek(t) {
      time = Math.min(duration, Math.max(0, t));
      notify();
    },
    play() {
      if (playing || time >= duration) return;
      playing = true;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    },
    pause() {
      playing = false;
      cancelAnimationFrame(raf);
    },
    subscribe(cb) {
      subs.add(cb);
      return () => void subs.delete(cb);
    },
    clips: () => clips,
    subscribeClips: () => () => undefined,
    stateAt: clipState,
    settledAt,
  };
}

let current: Transport | null = null;
/** The transport the page plays the intro on (the clock, unless the inspect build has set DialKit's) */
export const transport = () => (current ??= clock());
export function setTransport(t: Transport) {
  current = t;
}
