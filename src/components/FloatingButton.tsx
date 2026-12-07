import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, spring, useMotionValue, useMotionValueEvent, useTransform, type AnimationPlaybackControls } from 'motion/react';
import type { Transition as TransitionConfig } from '../spec/motion';
import { floatingButton } from '../data/landing';
import { useBenefitDetails } from './benefitDetailsStore';
import { BUTTON_IN_CLIP, BUTTON_OPEN_CLIP, clipValue } from '../motion/intro';
import { useBoot } from '../motion/Boot';
import { toMotion, useTuning, type Tuning } from '../motion/tuning';
import { timeScale } from '../motion/config';
import { easing, frameAt, line, loopLength, SHAFT_TOP, STEM, stemOutline, STROKE, TIP, type ArrowMotion, type StemFrame, type Timing } from '../motion/arrow';
import { contentScroll, currentFit, scrollerRef } from '../layout';
import s_ from './FloatingButton.module.css';

/** The minimized pill (Figma 3259:20804): a 40 x 40 circle, the arrow 8 in from every side */
const MIN_WIDTH = 40;
/** The open pill's right padding (12) less the minimized one's (8): the arrow moves this much less to land centred */
const ARROW_RIGHT_EXTRA = 4;
/** With reduced motion the arrow stays still and fades softly instead (opacity only), as in icon-motion */
const REDUCED_FADE = 0.45;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** An element's top in the page's content px (offsetTop ignores the zoom and the entry's rise), as AppBar.tsx */
function contentTop(el: HTMLElement) {
  let y = 0;
  let n: HTMLElement | null = el;
  while (n && !n.hasAttribute('data-page')) {
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return y;
}

/** A DialKit curve (easing or spring) as a Timing the arrow maths can sample, stretched by slow motion (k) */
export function toTiming(t: TransitionConfig, k = 1): Timing {
  if (t.type === 'easing') return easing(t.duration * k, t.ease);
  const physics = t.stiffness !== undefined || t.damping !== undefined || t.mass !== undefined;
  const gen = physics
    ? spring({ keyframes: [0, 1], stiffness: (t.stiffness ?? 400) / (k * k), damping: (t.damping ?? 17) / k, mass: t.mass ?? 1 })
    : spring({ keyframes: [0, 1], visualDuration: (t.visualDuration ?? 0.3) * k, bounce: t.bounce ?? 0 });
  let settle = 0;
  while (settle < 10 && !gen.next(settle * 1000).done) settle += 0.005;
  const duration = physics ? settle : (t.visualDuration ?? 0.3) * k;
  return { duration, settle, at: (s) => (s <= 0 ? 0 : s >= settle ? 1 : gen.next(s * 1000).value) };
}

/** Floating button · Arrow → the arrow's motion */
export function arrowMotion(a: Tuning['fab']['arrow'], k = 1): ArrowMotion {
  return {
    bob: { distance: a.distance, down: toTiming(a.down, k), hold: (a.holdMs / 1000) * k, up: toTiming(a.up, k), rest: (a.restMs / 1000) * k },
    spin: { style: a.style, motion: toTiming(a.spin, k), startAt: (a.spinAtMs / 1000) * k, turns: a.turns, stagger: (a.staggerMs / 1000) * k, direction: a.direction },
    depth: { perspective: a.perspective, tilt: a.tilt, backFade: a.backFade, edgeOn: a.edgeOn },
  };
}

const restStem = (side: 'left' | 'right') => stemOutline(TIP, { x: TIP.x + STEM[side].x, y: TIP.y + STEM[side].y }, 1);

/**
 * The floating button (Figma 3298:5553 "Floating Button Implementation", Vineel, 2026-12-05): a gold pill 16 above the
 * navigation bar, centred, that takes the member to Your Membership Benefits.
 *
 * - **Entrance** (the Intro timeline, after Compare has come in): Floating button · Slide in brings it up from below the
 *   screen minimized (the 40 x 40 arrow circle, 3259:20804), then Expand opens it on screen to Explore New Benefits
 *   (3259:20363). The pill is laid out open once; a window (clip-path) over it opens from its middle 40 while the arrow
 *   slides to its place with the label riding alongside it, fading in, and the gold fill is scaled to the window so its gradient always runs
 *   across what shows, as Figma's minimized pill has it. Transform, opacity and clip-path only: nothing is laid out per
 *   frame.
 * - **Scroll**: once the page scrolls past Top px it slides away (Away), and it comes back (Back) only at the top again,
 *   Comes back times (2) and no more: from the third return to the top it stays away for the rest of the visit.
 * - **Explored**: once the member has tapped any benefit row (its details card opened), they have explored the benefits
 *   and the button stays away for the rest of the visit, back at the top too (Vineel, 2026-12-05).
 * - **Tap**: the page scrolls to Your Membership Benefits (its title Lands under app bar px under the app bar) and the
 *   button leaves for the rest of the visit (a reload or Replay intro brings it back; Vineel, 2026-12-05). A touch or
 *   wheel during that scroll hands the page straight back to the finger.
 * - **Arrow**: Vineel's Arrow Down micro-interaction (it bobs while its stems turn around the shaft), looping while the
 *   button is open and on screen, painted straight into the SVG each frame (no React render).
 * - **Reduced motion**: the button only fades in and out, the scroll jumps, the arrow stays still and fades softly.
 */
export function FloatingButton() {
  const t = useTuning().fab;
  const { reduced, enteredAt } = useBoot();

  // The entrance at the playhead (intro.ts), and the scroll's away (0 = in place, 1 = gone)
  const slideY = clipValue(BUTTON_IN_CLIP, 'y');
  const slideOpacity = clipValue(BUTTON_IN_CLIP, 'opacity');
  const open = clipValue(BUTTON_OPEN_CLIP, 'open');
  const away = useMotionValue(0);
  const awayPx = useMotionValue(reduced ? 0 : t.awayPx);
  useEffect(() => awayPx.set(reduced ? 0 : t.awayPx), [awayPx, reduced, t.awayPx]);

  // Tapped this visit; at the top of the page now; how often it has come back to the top after scrolling away
  const [dismissed, setDismissed] = useState(false);
  const [atTop, setAtTop] = useState(true);
  const [returns, setReturns] = useState(0);
  // Has explored the benefits: tapped a benefit row, which opens its details card
  const [explored, setExplored] = useState(false);
  const details = useBenefitDetails();
  useEffect(() => {
    if (details) setExplored(true);
  }, [details]);
  // Replay intro (or scrubbing back before the entry) brings it back
  useEffect(() => {
    if (!enteredAt) {
      setDismissed(false);
      setReturns(0);
      setExplored(false);
    }
  }, [enteredAt]);

  // Has come in (its slide is past half way)
  const [arrived, setArrived] = useState(() => slideOpacity.get() > 0.5);
  useMotionValueEvent(slideOpacity, 'change', (v) => setArrived(v > 0.5));

  const top = useRef(t.top);
  top.current = t.top;
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    // Pulling past the top (Safari's rubber band) reads as the top
    const read = () => setAtTop(Math.max(0, contentScroll()) <= top.current);
    read();
    el.addEventListener('scroll', read, { passive: true });
    return () => el.removeEventListener('scroll', read);
  }, [t.top]);

  // Each time the page leaves the top with the button there and comes back, that's a return. It comes back Comes back
  // times (2) and no more: from the next return it stays away for the rest of the visit (Vineel, 2026-12-05)
  const leftWithButton = useRef(false);
  useEffect(() => {
    if (!atTop) {
      if (arrived) leftWithButton.current = true;
    } else if (leftWithButton.current) {
      leftWithButton.current = false;
      setReturns((n) => n + 1);
    }
  }, [atTop]); // eslint-disable-line react-hooks/exhaustive-deps
  const retired = returns > t.returns;

  const gone = dismissed || retired || explored || !atTop;
  useEffect(() => {
    const c = animate(away, gone ? 1 : 0, reduced ? { duration: 0.2 * timeScale.get(), ease: 'linear' } : toMotion(gone ? t.away : t.back));
    return () => c.stop();
  }, [gone, reduced, t.away, t.back, away]);

  // Takes taps once it has come in and while it isn't on its way out
  const [opened, setOpened] = useState(() => open.get() >= 0.999);
  useMotionValueEvent(open, 'change', (v) => setOpened(v >= 0.999));
  const live = arrived && !gone;

  // Half the difference between the open pill and the minimized one, in content px
  const button = useRef<HTMLButtonElement>(null);
  const inset = useMotionValue(71.5);
  useLayoutEffect(() => {
    const el = button.current;
    if (!el) return;
    const measure = () => inset.set(Math.max(0, (el.offsetWidth - MIN_WIDTH) / 2));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [inset]);

  const y = useTransform(() => slideY.get() + away.get() * awayPx.get());
  const opacity = useTransform(() => slideOpacity.get() * (1 - away.get()));
  const closed = useTransform(() => 1 - clamp01(open.get()));
  const clipPath = useTransform(() => `inset(0px ${(inset.get() * closed.get()).toFixed(3)}px round 100px)`);
  const fillScale = useTransform(() => {
    const w = MIN_WIDTH + 2 * inset.get();
    return (w - 2 * inset.get() * closed.get()) / w;
  });
  // The label and the arrow move as one: minimized, the label waits left of the arrow, outside the window; as the
  // window opens it slides out from behind the arrow, so the two never cross
  const arrowX = useTransform(() => -Math.max(0, inset.get() - ARROW_RIGHT_EXTRA) * closed.get());
  const labelOpacity = useTransform(() => clamp01((open.get() - t.labelFrom) / Math.max(0.01, t.labelTo - t.labelFrom)));

  // ── The tap: scroll to Your Membership Benefits ────────────────────────────────────────
  const scrolling = useRef<AnimationPlaybackControls | null>(null);
  useEffect(() => () => scrolling.current?.stop(), []);
  const go = () => {
    setDismissed(true);
    const el = scrollerRef.current;
    const title = document.getElementById('benefits-title');
    if (!el || !title) return;
    const k = currentFit().k;
    const bar = document.querySelector<HTMLElement>('[data-app-bar]')?.offsetHeight ?? 96;
    const max = el.scrollHeight - el.clientHeight;
    const to = Math.min(max, Math.max(0, (contentTop(title) - bar - t.landing) * k));
    const arrive = () => {
      // Focus follows the page, so a screen reader carries on from the benefits
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    };
    scrolling.current?.stop();
    if (reduced) {
      el.scrollTop = to;
      arrive();
      return;
    }
    const stop = () => {
      scrolling.current?.stop();
      scrolling.current = null;
      off();
    };
    const off = () => {
      el.removeEventListener('touchstart', stop);
      el.removeEventListener('wheel', stop);
    };
    // The finger (or a wheel) takes over at once
    el.addEventListener('touchstart', stop, { passive: true });
    el.addEventListener('wheel', stop, { passive: true });
    scrolling.current = animate(el.scrollTop, to, {
      ...toMotion(t.scroll),
      onUpdate: (v) => void (el.scrollTop = v),
      onComplete: () => {
        off();
        scrolling.current = null;
        arrive();
      },
    });
  };

  return (
    <div className={s_.dock} inert={!live} data-floating-button="" data-live={live || undefined}>
      <motion.div className={s_.float} style={{ y, opacity }}>
        <button ref={button} type="button" className={`${s_.button} hit`} onClick={go}>
          <motion.span className={s_.pill} style={{ clipPath }}>
            <motion.span className={s_.fill} style={{ scaleX: fillScale }} aria-hidden="true" />
            <motion.span className={`${s_.label} noLiga`} style={{ x: arrowX, opacity: labelOpacity }}>
              {floatingButton.label}
            </motion.span>
            <motion.span className={s_.icon} style={{ x: arrowX }} aria-hidden="true">
              <Arrow playing={opened && live} />
            </motion.span>
          </motion.span>
        </button>
      </motion.div>
    </div>
  );
}

/**
 * The arrow, looping while `playing` (open and on screen), from rest after Starts after open ms. The shaft is a 1.5
 * stroke; each stem is a filled bar with two slots, under and over the shaft, so a stem swinging behind passes under it.
 */
function Arrow({ playing }: { playing: boolean }) {
  const a = useTuning().fab.arrow;
  const { reduced } = useBoot();
  const live = useRef({ a, reduced });
  live.current = { a, reduced };
  const group = useRef<SVGGElement>(null);
  const slots = useRef<Record<string, SVGPathElement | null>>({});

  useEffect(() => {
    const g = group.current;
    const paint = (side: 'left' | 'right', st: StemFrame, backFade: number) => {
      const on = slots.current[`${side}-${st.behind ? 'back' : 'front'}`];
      const off = slots.current[`${side}-${st.behind ? 'front' : 'back'}`];
      off?.setAttribute('d', '');
      if (!on) return;
      on.setAttribute('d', stemOutline(TIP, st.end, st.width));
      on.style.opacity = String(1 - backFade * st.back);
    };
    const rest = () => {
      g?.setAttribute('transform', 'translate(0 0)');
      if (g) g.style.opacity = '1';
      for (const side of ['left', 'right'] as const) {
        slots.current[`${side}-back`]?.setAttribute('d', '');
        const front = slots.current[`${side}-front`];
        front?.setAttribute('d', restStem(side));
        if (front) front.style.opacity = '1';
      }
    };
    if (!playing || !g) return rest();
    const origin = performance.now() + live.current.a.startMs * timeScale.get();
    let raf = 0;
    let key = '';
    let m = arrowMotion(live.current.a, timeScale.get());
    let L = loopLength(m);
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      const { a: dials, reduced: still } = live.current;
      const k = timeScale.get();
      const next = JSON.stringify(dials) + k;
      if (next !== key) {
        key = next;
        m = arrowMotion(dials, k);
        L = Math.max(loopLength(m), 1e-3);
      }
      const time = now < origin ? 0 : (((now - origin) / 1000) % L);
      const moving = frameAt(time, m);
      const frame = still ? { ...frameAt(0, m), bobAmount: moving.bobAmount } : moving;
      g.setAttribute('transform', `translate(0 ${frame.y.toFixed(4)})`);
      g.style.opacity = String(still ? 1 - REDUCED_FADE * moving.bobAmount : 1);
      paint('left', frame.left, m.depth.backFade);
      paint('right', frame.right, m.depth.backFade);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      rest();
    };
  }, [playing]);

  const slot = (key: string, d: string) => (
    <path
      ref={(el) => {
        slots.current[key] = el;
      }}
      d={d}
    />
  );
  // overflow visible: the bob carries the tip below the 24 px box, still inside the pill
  return (
    <svg viewBox="0 0 24 24" width={24} height={24} overflow="visible" focusable="false">
      <g ref={group} fill="currentColor">
        {slot('left-back', '')}
        {slot('right-back', '')}
        <path d={line(SHAFT_TOP, TIP)} fill="none" stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" />
        {slot('left-front', restStem('left'))}
        {slot('right-front', restStem('right'))}
      </g>
    </svg>
  );
}
