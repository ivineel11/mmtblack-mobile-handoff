import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { spring, type Transition as MotionTransition } from 'motion/react';
import { EASE_OUT, LOADING, MOTION, type Transition } from '../spec/motion';
import { timeScale } from './config';

/**
 * The motion values the page reads, through useTuning(). On the live site they are src/spec/motion.ts as it is. In the
 * inspect build (localhost and the reference link) DialKit's panel provides them instead, starting from the same spec
 * (src/dev/dials.tsx), so every value can be tuned live. Either way the shape is the same: `Tuning`.
 */

export type { Transition };

const query = new URLSearchParams(location.search);

/** Transition → Motion transition, stretched by the slow-motion factor */
export function toMotion(t: Transition, delayMs = 0): MotionTransition {
  const k = timeScale.get();
  const delay = (delayMs / 1000) * k;
  if (t.type === 'easing') return { type: 'tween', duration: t.duration * k, ease: t.ease, delay };
  if (t.stiffness !== undefined || t.damping !== undefined || t.mass !== undefined) {
    // Slowing time by k: stiffness / k², damping / k
    return { type: 'spring', stiffness: (t.stiffness ?? 400) / (k * k), damping: (t.damping ?? 17) / k, mass: t.mass ?? 1, delay };
  }
  return { type: 'spring', visualDuration: (t.visualDuration ?? 0.3) * k, bounce: t.bounce ?? 0, delay };
}

/** Transition → a CSS transition timing ("400ms cubic-bezier(…)"), stretched by the slow-motion factor.
 *  Springs become a CSS linear() curve (Motion's spring generator), so CSS transitions can use any curve. */
export function toCss(t: Transition): string {
  const k = timeScale.get();
  if (t.type === 'easing') return `${Math.round(t.duration * 1000 * k)}ms cubic-bezier(${t.ease.join(', ')})`;
  const physics = t.stiffness !== undefined || t.damping !== undefined || t.mass !== undefined;
  const g = physics
    ? spring({ stiffness: t.stiffness ?? 400, damping: t.damping ?? 17, mass: t.mass ?? 1, keyframes: [0, 1] })
    : spring(t.visualDuration ?? 0.3, t.bounce ?? 0);
  const m = String(g).match(/^([\d.]+)ms (.+)$/);
  return m ? `${Math.round(Number(m[1]) * k)}ms ${m[2]}` : `${Math.round(400 * k)}ms cubic-bezier(${EASE_OUT.join(', ')})`;
}

// ── Prototype settings from the address (both builds) ────────────────────────────────────────────────────────────────

// ?load=slow simulates a 3 s load; ?load=<ms> simulates a load of that length
const loadParam = query.get('load');
export const loadMs = loadParam === 'slow' ? 3000 : Number(loadParam) >= 0 && loadParam !== null && loadParam !== '' ? Math.min(8000, Number(loadParam)) : null;
/** How the skeleton is timed. 'page': the page's own loading (fonts and first-screen images), lasting at least
 *  LOADING.load; the live site. 'real': a simulated load of LOADING.load (or ?load=). 'scripted': the timeline as is */
export type LoadingMode = 'real' | 'page' | 'scripted';
export const defaultLoadingMode: LoadingMode = import.meta.env.VITE_LOADING === 'page' && loadMs === null ? 'page' : 'real';

/** Phone widths the preview offers: Android 360 to 412, iPhone 375 to 440 */
export const DEVICE_WIDTHS = [360, 375, 390, 393, 402, 412, 430, 440] as const;
const widthParam = Number(query.get('w'));
// ?bars=show or ?bars=hide sets the Phone bars default (screenshot checks against Figma use show)
const barsParam = query.get('bars');
/** The phone the page is previewed in on a computer (a real phone always shows it full screen) */
export const PREVIEW = {
  width: DEVICE_WIDTHS.includes(widthParam as (typeof DEVICE_WIDTHS)[number]) ? widthParam : 360,
  height: 800,
  /** How much the 360 design grows on wider phones: 1 = fully (440 = 122%), 0 = never */
  grow: 1,
  /** 'auto': Figma's status and navigation bars on the preview phone, none on a real phone */
  bars: (barsParam === 'show' || barsParam === 'hide' ? barsParam : 'auto') as 'auto' | 'show' | 'hide',
  /** Scales the preview phone down to fit a short window */
  fit: true,
};
/** Slow motion (?slow=4) */
export const SLOW = Math.max(1, Number(query.get('slow')) || 1);

export type Tuning = Omit<typeof MOTION, 'loading'> & {
  slow: number;
  loading: typeof LOADING & { mode: LoadingMode };
  preview: Omit<typeof PREVIEW, 'width'> & { width: number };
};

/** The live site's values: the spec, with the prototype settings above */
export const LIVE: Tuning = {
  ...MOTION,
  slow: SLOW,
  loading: { ...LOADING, mode: defaultLoadingMode, load: loadMs ?? LOADING.load },
  preview: PREVIEW,
};

type Ctx = { t: Tuning; actions: React.MutableRefObject<((path: string) => void) | null> };
const TuningCtx = createContext<Ctx | null>(null);

/** Provides a set of values to the page (the live one below, or DialKit's in the inspect build) */
export function TuningScope({ t, actions: given, children }: { t: Tuning; actions?: Ctx['actions']; children: ReactNode }) {
  const own = useRef<((path: string) => void) | null>(null);
  const actions = given ?? own;
  timeScale.set(t.slow); // read by s() and toMotion() at render time
  if (import.meta.env.DEV) (window as unknown as { __tuning?: Tuning }).__tuning = t; // for automated checks

  // Press and hover live in CSS
  const { press } = t;
  useEffect(() => {
    const r = document.documentElement.style;
    r.setProperty('--press-scale', String(press.scale));
    r.setProperty('--press-ms', `${press.ms}ms`);
    r.setProperty('--press-opacity', String(press.rowOpacity));
    r.setProperty('--earn-press', press.earnPress);
    r.setProperty('--nudge', `${press.nudge}px`);
    r.setProperty('--nudge-ms', `${press.nudgeMs}ms`);
    r.setProperty('--colour-ms', `${press.colourMs}ms`);
  }, [press.scale, press.ms, press.rowOpacity, press.earnPress, press.nudge, press.nudgeMs, press.colourMs]);

  const value = useMemo(() => ({ t, actions }), [JSON.stringify(t)]); // eslint-disable-line react-hooks/exhaustive-deps
  return <TuningCtx.Provider value={value}>{children}</TuningCtx.Provider>;
}

/** The live site: the spec's values */
export function TuningProvider({ children }: { children: ReactNode }) {
  return <TuningScope t={LIVE}>{children}</TuningScope>;
}

export const useTuning = () => {
  const c = useContext(TuningCtx);
  if (!c) throw new Error('useTuning outside TuningProvider');
  return c.t;
};
/** The inspect build's Playback buttons (Replay intro, Replay entry) call this */
export const useTuningActions = () => {
  const c = useContext(TuningCtx);
  if (!c) throw new Error('useTuningActions outside TuningProvider');
  return c.actions;
};
