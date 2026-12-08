import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { animate, cubicBezier, spring, useMotionValue, type AnimationPlaybackControls } from 'motion/react';
import type { Transition as TransitionConfig } from '../spec/motion';
import { benefits, type Benefit, type BenefitDetails as Details } from '../data/landing';
import { benefitDetails, useBenefitDetails, type OpenBenefit } from './benefitDetailsStore';
import { RowFace, rowClasses } from './Benefits';
import { toMotion, useTuning } from '../motion/tuning';
import { useBoot } from '../motion/Boot';
import { EASE_OUT, timeScale } from '../motion/config';
import {
  clamp01,
  dragCloses,
  draggedRect,
  morphFrame,
  revealClip,
  revealFrame,
  revealTransform,
  sampleAt,
  sampleTransition,
  shadowOpacity,
  surfacePlace,
  type BezierFactory,
  type Corners,
  type Morph,
  type SpringFactory,
} from '../motion/containerTransform';
import { CAROUSEL, cardFrame, edgeBand, geometry, nearest, position, shortness, sideDelay, swipeTarget } from '../motion/carousel';
import { useFit } from '../layout';
import { pictureSizes } from './cardPictures';
import s_ from './BenefitDetails.module.css';

type Card = Benefit & { details: Details };
const cards = benefits.items.filter((b): b is Card => !!b.details);

/**
 * The benefit details carousel, Figma 3282:33359 "Benefit Details Interaction" (2026-12-04): every benefit's details
 * card (section 3064:5900) in one row, in the list's order, over the scrim. A tap on a benefit row grows the row into its
 * card in focus, in its place in the row (the third row's card third, centred), and the cards beside it then slide in;
 * swiping sideways brings the others into focus, the card in focus tall and the rest short, trading height as the row
 * moves (scroll-linked, caught wherever the finger lands). The button under the text (Okay, Got It), the scrim, Escape
 * or pulling the card in focus down shrink it back into its row. Figma hid the close button on 2026-12-07, so there is none.
 *
 * The grow and the shrink are a container transform (src/motion/containerTransform.ts) driven by one spring, so they
 * turn round at any point: the card is laid out once and revealed through a window that comes in from the row's edges
 * to the card's, every frame handed to the browser as keyframes (2026-11-29). Once the card has landed the carousel
 * takes over: its row follows the finger 1:1 and, let go, springs to its card with the finger's speed (Emil Kowalski's
 * gesture rules). A card changes height by transforms and a clip only (src/motion/carousel.ts), so nothing is laid out
 * as it moves. While it's open the page behind holds still: no scrolling, no focus, and the backdrop pauses (App.tsx).
 */
export function BenefitDetailsLayer() {
  const open = useBenefitDetails();
  if (!open || !cards.some((c) => c.id === open.id)) return null;
  return <Carousel key={open.session} open={open} />;
}

/** The list's corner radius on the row's corners: the first row's top and the last row's bottom are rounded */
function rowCorners(row: HTMLElement, a: { top: number; bottom: number }): Corners {
  const list = row.closest<HTMLElement>(`.${rowClasses.list}`);
  if (!list) return [0, 0, 0, 0];
  const r = parseFloat(getComputedStyle(list).borderTopLeftRadius) || 0;
  const b = list.getBoundingClientRect();
  const top = Math.abs(a.top - b.top) < 1 ? r : 0;
  const bottom = Math.abs(a.bottom - b.bottom) < 1 ? r : 0;
  return [top, top, bottom, bottom];
}

/** A card's row in the list, if it is in sight: not behind a closed View more benefits (laid out as nothing), and wholly
 *  on the screen below the app bar (`top`, screen px) */
function shownRow(id: string, screen: DOMRect, top: number): HTMLElement | null {
  const row = document.querySelector<HTMLElement>(`[data-page] [data-benefit="${id}"]`);
  if (!row) return null;
  const r = row.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.top >= top - 0.5 && r.bottom <= screen.bottom + 0.5 ? row : null;
}

/** White under the card's content, inside the window's reach, so a bouncy spring can carry the window past the card */
const EXTRA = 120;
/** Keyframes every 1/120 s: a ProMotion screen gets a fresh position each refresh */
const STEP = 1000 / 120;
/** How far a card's top and bottom come in beside the one in focus (572 → 472) */
const MAX_INSET = (CAROUSEL.height - CAROUSEL.short) / 2;
const px = (v: number) => Math.round(v * 100) / 100;

type MorphFrame = { box: Keyframe; surface: Keyframe; row: Keyframe; card: Keyframe; picture: Keyframe; shadow: Keyframe; scrim: Keyframe; blur: Keyframe };
type Run = { to: 0 | 1; values: number[]; k: number; anims: Animation[] };
type Phase = 'opening' | 'open' | 'closing';

/** One card's elements in the row: moved per frame as its height follows the row (applyCard) */
type SlotEls = {
  lift: HTMLDivElement | null;
  enter: HTMLDivElement | null;
  bandTop: HTMLDivElement | null;
  bandMid: HTMLDivElement | null;
  bandBottom: HTMLDivElement | null;
  whiteTop: HTMLDivElement | null;
  whiteBottom: HTMLDivElement | null;
  frame: HTMLDivElement | null;
  picture: HTMLImageElement | null;
  content: HTMLDivElement | null;
  cta: HTMLButtonElement | null;
};
const noSlot = (): SlotEls => ({
  lift: null,
  enter: null,
  bandTop: null,
  bandMid: null,
  bandBottom: null,
  whiteTop: null,
  whiteBottom: null,
  frame: null,
  picture: null,
  content: null,
  cta: null,
});

/** A finger on the row: which way it is going (decided once it has moved a little), and its last 80 ms */
type Gesture = { id: number; x0: number; y0: number; s0: number; d0: number; from: number; slot: number; el: Element; axis: 'x' | 'y' | null; samples: { t: number; x: number; y: number }[] };

function Carousel({ open }: { open: OpenBenefit }) {
  const n = cards.length;
  const start = Math.max(0, cards.findIndex((c) => c.id === open.id));
  const { reduced } = useBoot();
  const tune = useTuning().details;
  const fit = useFit();
  const live = useRef({ tune, reduced });
  live.current = { tune, reduced };
  const g = useMemo(() => geometry(n, fit.layoutWidth), [n, fit.layoutWidth]);
  const geo = useRef(g);
  geo.current = g;

  /** The card in focus: its buttons take focus and taps, its row stays empty, and closing shrinks it back into its row */
  const [active, setActive] = useState(start);
  const activeRef = useRef(start);
  const [phase, setPhaseState] = useState<Phase>('opening');
  const phaseRef = useRef<Phase>('opening');
  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };
  /** Figma's scrim blur, once the card has landed (Scrim blur · After it lands) */
  const [blurred, setBlurred] = useState(false);
  /** How far from the card tapped the row is laid out: only it on the tap, its neighbours a couple of frames into the
   *  grow, the rest the frame after, so no one frame lays out every card (with reduced motion they all fade in together,
   *  so all at once) */
  const [ring, setRing] = useState(reduced ? n : 0);
  const openedAt = useRef(performance.now());

  const layer = useRef<HTMLDivElement>(null);
  const blur = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const bars = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const slots = useRef<SlotEls[]>(cards.map(noSlot));
  // The grow and the shrink: one white surface with the row's face and a copy of the card in focus
  const box = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const rowFace = useRef<HTMLDivElement>(null);
  const cardFace = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLImageElement>(null);

  /** The row's scroll (content px), and how far the card in focus has been pulled down */
  const s = useMotionValue(g.snaps[start]);
  const drag = useMotionValue(0);
  const trackAnim = useRef<AnimationPlaybackControls | null>(null);
  const dragAnim = useRef<AnimationPlaybackControls | null>(null);
  const closing = useRef(false);
  /** Screen px per content px: the page's zoom (layout.ts) times the preview phone's fit, measured on a 100 px probe */
  const zoom = useRef(1);
  /** Where the row sits on the screen: its top, and its scale on a screen too short for the card */
  const place = useRef({ y: 114, fit: 1, w: 360, h: 800 });
  /** Each card's picture frame in focus (content px), measured once */
  const frames = useRef<{ frameW: number; frameH: number }[]>([]);
  /** Each card's last shortness, so a frame only touches the cards that changed */
  const drawn = useRef<number[]>([]);
  /** The row to give focus back to once closed */
  const returnTo = useRef<HTMLElement>(open.from);

  // ── The row: heights follow the scroll ──────────────────────────────────────────────

  /** One card at shortness k: its top and bottom in by up to 50 (the shadow and the white in three and two pieces, so
   *  only transforms change), the picture's frame clipped and the picture re-fitted, the copy up */
  const applyCard = useCallback((i: number, k: number) => {
    const el = slots.current[i];
    const pic = frames.current[i];
    const d = cards[i].details.image;
    if (!el || !pic) return;
    const f = cardFrame(k, { ...pic, w: d.width, h: d.height, short: d.short });
    const y = (v: number) => (v ? `translateY(${px(v)}px)` : '');
    if (el.bandTop) el.bandTop.style.transform = y(f.inset);
    if (el.bandBottom) el.bandBottom.style.transform = y(-f.inset);
    if (el.bandMid) el.bandMid.style.transform = f.inset ? `scaleY(${px(1 - f.inset / MAX_INSET)})` : '';
    if (el.whiteTop) el.whiteTop.style.transform = y(f.inset);
    if (el.whiteBottom) el.whiteBottom.style.transform = y(-f.inset);
    if (el.frame) el.frame.style.clipPath = f.inset ? `inset(${px(f.inset)}px 0px ${px(f.inset)}px 0px round 16px)` : '';
    if (el.picture) el.picture.style.transform = f.picture === 1 ? '' : `scale(${Math.round(f.picture * 10000) / 10000})`;
    if (el.content) el.content.style.transform = y(-f.inset);
  }, []);

  const drawTrack = useCallback(
    (v: number) => {
      const t = track.current;
      if (t) t.style.transform = `translate3d(${px(-v)}px, 0, 0)`;
      const f = position(v, geo.current.snaps);
      for (let i = 0; i < n; i++) {
        const k = shortness(f, i);
        if (drawn.current[i] === k) continue;
        drawn.current[i] = k;
        applyCard(i, k);
      }
    },
    [n, applyCard],
  );

  /** Where each card's picture frame is, and where the row sits on this screen (content px) */
  const measureRow = useCallback(() => {
    const l = layer.current;
    const pr = probe.current;
    if (!l || !pr) return;
    const z = pr.getBoundingClientRect().width / 100 || 1;
    zoom.current = z;
    const unit = (pr.offsetHeight || 100) / 100;
    frames.current = slots.current.map((el) => ({ frameW: (el.frame?.offsetWidth ?? 270) / unit, frameH: (el.frame?.offsetHeight ?? 364) / unit }));
    const screen = l.getBoundingClientRect();
    const w = screen.width / z;
    const h = screen.height / z;
    // The status bar and the home indicator: the row stays clear of them, and scales down on a screen too short for it
    const insets = bars.current?.getBoundingClientRect();
    const top = (insets ? insets.top - screen.top : 0) / z + 16;
    const bottom = (insets ? screen.bottom - insets.bottom : 0) / z + 16;
    const fitIn = Math.min(1, Math.max(0, h - top - bottom) / CAROUSEL.height) || 1;
    const tall = CAROUSEL.height * fitIn;
    const y = Math.min(Math.max(Math.round((h - tall) / 2), top), Math.max(top, h - bottom - tall));
    place.current = { y, fit: fitIn, w, h };
    if (stage.current) stage.current.style.transform = `translateY(${px(y)}px) scale(${Math.round(fitIn * 10000) / 10000})`;
    drawn.current = [];
  }, []);

  /** Card `i` where it rests in focus, on the screen (content px) */
  const restRect = useCallback((i: number) => {
    const { y, fit: k, w } = place.current;
    const gg = geo.current;
    return { x: w / 2 + (gg.left[i] - gg.snaps[i] - w / 2) * k, y, w: gg.card * k, h: CAROUSEL.height * k };
  }, []);

  // ── The grow and the shrink (container transform) ───────────────────────────────────

  const morph = useRef<Morph | null>(null);
  /** The card's face inside the surface: this far in from the row's face, so it doesn't move sideways */
  const offset = useRef(0);
  const surfaceSize = useRef({ w: 328, h: CAROUSEL.height });
  /** The row's own opacity as the card leaves it, so its content doesn't jump */
  const rowStart = useRef(1);
  /** The scrim as a pull had left it, so closing from a pull carries on from there */
  const scrimFrom = useRef(1);

  /** The row and the card's resting place, in content px. The surface and its faces are laid out here, once. */
  const measureMorph = useCallback((from: HTMLElement, i: number) => {
    const pr = probe.current;
    const b = box.current;
    const sf = surface.current;
    const cw = cardFace.current;
    const sh = shadow.current;
    if (!pr || !b || !sf || !cw || !sh) return;
    const origin = pr.getBoundingClientRect();
    const z = origin.width / 100 || 1;
    const local = (x: number, y: number) => ({ x: (x - origin.left) / z, y: (y - origin.top) / z });
    // A tap lands while the row is still scaled down by its press (Benefits.module.css), about its centre. The surface
    // starts on the row as it looks, but its face is laid out at the row's own width.
    const row = from.getBoundingClientRect();
    const pressed = parseFloat(getComputedStyle(from).scale) || 1;
    const at = local(row.left, row.top);
    const seen = { w: row.width / z, h: row.height / z };
    const w = seen.w / pressed;
    const h0 = seen.h / pressed;
    const restX = at.x + (seen.w - w) / 2;
    const restTop = row.top + (row.height - h0 * z) / 2;
    const to = restRect(i);
    const k = to.w / geo.current.card;
    const off = Math.max(0, (to.x - restX) / k);
    offset.current = off;
    const sw = Math.max(w, off + geo.current.card);
    surfaceSize.current = { w: sw, h: CAROUSEL.height };
    if (rowFace.current) rowFace.current.style.width = `${w}px`;
    cw.style.left = `${off}px`;
    cw.style.width = `${geo.current.card}px`;
    sh.style.left = `${off}px`;
    sh.style.width = `${geo.current.card}px`;
    b.style.width = `${sw}px`;
    b.style.height = `${CAROUSEL.height}px`;
    sf.style.width = `${sw}px`;
    sf.style.height = `${CAROUSEL.height + EXTRA}px`;
    rowStart.current = Number(getComputedStyle(from).opacity) || 1;
    morph.current = {
      from: { x: at.x, y: at.y, w: seen.w, h: seen.h },
      to,
      fromRadius: rowCorners(from, { top: restTop, bottom: restTop + h0 * z }),
      toRadius: 24 * k,
      rowWidth: w,
      cardWidth: geo.current.card,
    };
  }, [restRect]);

  /** A frame of the grow: the surface's place and window, the two faces, the picture, the shadow and the scrim */
  const frameAt = useCallback((p: number): MorphFrame | null => {
    const m = morph.current;
    if (!m) return null;
    const { tune } = live.current;
    const fr = morphFrame(p, m, tune);
    const r = revealFrame(fr.rect, fr.radius, surfaceSize.current, EXTRA, surfacePlace(p, m, offset.current));
    const lift = fr.lift * scrimFrom.current;
    return {
      box: { transform: revealTransform(r) },
      surface: { clipPath: revealClip(r) },
      row: { opacity: fr.rowOpacity * rowStart.current },
      card: { opacity: fr.cardOpacity },
      picture: { transform: fr.pictureScale === 1 ? 'none' : `scale(${Math.round(fr.pictureScale * 10000) / 10000})` },
      shadow: { opacity: shadowOpacity(p) },
      scrim: { opacity: lift },
      blur: { opacity: tune.blur === 'always' ? lift : 0 },
    };
  }, []);

  const targets = () =>
    [
      ['box', box.current],
      ['surface', surface.current],
      ['row', rowFace.current],
      ['card', cardFace.current],
      ['picture', picture.current],
      ['shadow', shadow.current],
      ['scrim', scrim.current],
      // The blur follows the scrim frame by frame only when it runs Throughout; After it lands, CSS fades it in
      ['blur', live.current.tune.blur === 'always' ? blur.current : null],
    ] as [keyof MorphFrame, HTMLElement | null][];

  /** Draw a frame of the grow straight onto the elements */
  const apply = useCallback((p: number) => {
    const f = frameAt(p);
    if (!f) return;
    for (const [k, el] of targets()) if (el) Object.assign(el.style, f[k]);
  }, [frameAt]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Where the grow is heading (1 the card, 0 the row) and whether it has got there */
  const target = useRef<0 | 1>(1);
  const landed = useRef(false);
  const progress = useRef(0);
  const current = useRef<Run | null>(null);

  /** Where the running keyframes are now (progress, and its speed a second) */
  const now = useCallback(() => {
    const r = current.current;
    if (!r) return { value: progress.current, velocity: 0 };
    return sampleAt(r.values, STEP, Number(r.anims[0]?.currentTime ?? 0) / r.k);
  }, []);

  /** Stop the running keyframes, holding the frame they had reached */
  const halt = useCallback(() => {
    const r = current.current;
    if (!r) return;
    const { value } = now();
    current.current = null;
    progress.current = value;
    apply(value);
    for (const a of r.anims) a.cancel();
  }, [now, apply]);

  /** The surface and the card in focus in the row: one shows, the other not, swapped in the same frame */
  const showMorph = useCallback((on: boolean) => {
    if (box.current) box.current.style.visibility = on ? 'visible' : '';
    const enter = slots.current[activeRef.current]?.enter;
    if (enter) enter.style.opacity = on ? '0' : '';
  }, []);

  /** There: once open, the carousel takes over from the surface (and Figma's blur comes up, After it lands); once
   *  closed, the row shows again and the page is back */
  const land = useCallback(() => {
    if (landed.current) return;
    landed.current = true;
    progress.current = target.current;
    if (target.current === 0) {
      benefitDetails.done();
      return;
    }
    showMorph(false);
    setPhase('open');
    if (live.current.tune.blur === 'landed') setBlurred(true);
  }, [showMorph]);

  /** Spring the grow to 1 (open) or 0 (closed), from wherever it is now, keeping its speed (or a flick's). The spring is
   *  sampled into keyframes the browser plays itself; within 0.3 px of where it's going and barely moving, it lands. */
  const run = useCallback(
    (to: 0 | 1, velocity?: number) => {
      const { tune } = live.current;
      const { value: p, velocity: v } = now();
      halt();
      target.current = to;
      landed.current = false;
      if (to === 0) setBlurred(false);
      const m = morph.current;
      const span = m ? Math.max(Math.abs(m.to.y - m.from.y), Math.abs(m.to.h - m.from.h), Math.abs(m.to.w - m.from.w), 100) : 400;
      const screenPx = span * zoom.current;
      const { values } = sampleTransition(to ? tune.open : tune.close, p, to, {
        velocity: velocity ?? v,
        step: STEP,
        settled: (x, vel) => Math.abs(to - x) * screenPx < 0.3 && Math.abs(vel) * screenPx < 6,
        spring: spring as unknown as SpringFactory,
        bezier: cubicBezier as unknown as BezierFactory,
      });
      const frames = values.map((x) => frameAt(x)).filter((f): f is MorphFrame => !!f);
      const k = timeScale.get();
      const duration = Math.max(1, (values.length - 1) * STEP * k);
      if (frames.length < 2) {
        apply(to);
        land();
        return;
      }
      const anims: Animation[] = [];
      for (const [key, el] of targets()) {
        if (!el) continue;
        anims.push(el.animate(frames.map((f) => f[key]), { duration, easing: 'linear', fill: 'both' }));
      }
      const r: Run = { to, values, k, anims };
      current.current = r;
      anims[0]?.finished.then(
        () => {
          if (current.current !== r) return;
          // Hold the last frame as plain styles, so a redraw starts from it
          apply(to);
          for (const a of r.anims) a.cancel();
          current.current = null;
          land();
        },
        () => undefined,
      );
    },
    [now, halt, frameAt, apply, land], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ── The side cards ──────────────────────────────────────────────────────────────────

  const sideAnims = useRef(new Map<number, AnimationPlaybackControls>());
  /** The cards beside the one in focus slide in from further out, one step per card further from it (timed from the
   *  tap: `since` ms have gone by) */
  const sidesIn = useCallback((since: number) => {
    const { tune } = live.current;
    const a = activeRef.current;
    slots.current.forEach((el, i) => {
      if (i === a || !el.enter || sideAnims.current.has(i)) return;
      const x = Math.sign(i - a) * tune.sides.slide;
      // Hidden from the first frame, through their delay
      el.enter.style.opacity = '0';
      el.enter.style.transform = `translateX(${x}px)`;
      const delay = Math.max(0, sideDelay(i, a, tune.sides.delay, tune.sides.step) - since);
      sideAnims.current.set(i, animate(el.enter, { opacity: [0, 1], x: [x, 0] }, toMotion(tune.sides.motion, delay)));
    });
  }, []);
  /** Closing: they go together, back out the way they came */
  const sidesOut = useCallback(() => {
    const { tune, reduced: still } = live.current;
    const a = activeRef.current;
    const t = { duration: (tune.sides.outMs / 1000) * timeScale.get(), ease: [...EASE_OUT] as [number, number, number, number] };
    slots.current.forEach((el, i) => {
      if (i === a || !el.enter) return;
      sideAnims.current.get(i)?.stop();
      sideAnims.current.set(i, animate(el.enter, still ? { opacity: 0 } : { opacity: 0, x: Math.sign(i - a) * tune.sides.slide }, t));
    });
  }, []);

  // ── Moving the row ──────────────────────────────────────────────────────────────────

  /** Bring card `i` into focus: after a swipe with the finger's speed, or a step (arrow keys, a tap on a side card) */
  const goTo = useCallback(
    (i: number, how: 'swipe' | 'step', velocity = 0) => {
      const { tune, reduced: still } = live.current;
      const to = geo.current.snaps[i];
      trackAnim.current?.stop();
      if (still && how === 'step') s.set(to);
      else {
        const t: TransitionConfig = still ? { type: 'easing', duration: tune.carousel.reducedMs / 1000, ease: [...EASE_OUT] } : how === 'swipe' ? tune.carousel.settle : tune.carousel.step;
        trackAnim.current = animate(s, to, { ...toMotion(t), ...(still ? {} : { velocity: velocity / timeScale.get() }) });
      }
      if (i !== activeRef.current) {
        // A pull still springing back finishes on the card it belongs to, before another comes into focus
        if (drag.get() !== 0) {
          dragAnim.current?.stop();
          dragAnim.current = null;
          drag.set(0);
        }
        activeRef.current = i;
        setActive(i);
        benefitDetails.focus(cards[i].id);
      }
    },
    [s, drag],
  );

  // ── Pull down to close ──────────────────────────────────────────────────────────────

  /** The card in focus pulled down: it follows the finger, shrinking a little; the scrim lightens and the side cards fade */
  const applyPull = useCallback((d: number) => {
    const { tune } = live.current;
    const k = place.current.fit;
    const card = { x: 0, y: 0, w: geo.current.card, h: CAROUSEL.height };
    const pulled = draggedRect(card, d / k, tune.drag.shrink, tune.drag.over / k);
    const lift = slots.current[activeRef.current]?.lift;
    if (lift) lift.style.transform = d ? `translate(${px(pulled.rect.x)}px, ${px(pulled.rect.y)}px) scale(${Math.round(pulled.scale * 10000) / 10000})` : '';
    // Closing from a pull: the side cards and the scrim carry on from where the pull left them
    if (closing.current) return;
    const away = clamp01(Math.max(0, d) / Math.max(1, tune.drag.distance));
    slots.current.forEach((el, i) => {
      if (i !== activeRef.current && el.lift) el.lift.style.opacity = away ? String(1 - away) : '';
    });
    if (scrim.current) scrim.current.style.opacity = String(1 - tune.drag.scrimFade * away);
  }, []);

  // ── Closing ─────────────────────────────────────────────────────────────────────────

  const fadeAll = useCallback((then: () => void) => {
    const { tune } = live.current;
    const t = { duration: (tune.fadeMs / 1000) * timeScale.get(), ease: 'linear' as const };
    const els = [stage.current, scrim.current].filter((e): e is HTMLDivElement => !!e);
    Promise.all(els.map((el) => animate(el, { opacity: 0 }, t))).then(then, then);
  }, []);

  /** Shrink back into the row of the card in focus (or fade where it is, if that row is out of sight). From a pull, from
   *  where the finger left the card, with the flick's speed. */
  const close = useCallback(
    (flick = 0) => {
      if (closing.current) return;
      closing.current = true;
      benefitDetails.closing();
      gesture.current = null;
      trackAnim.current?.stop();
      dragAnim.current?.stop();
      setBlurred(false);
      const { tune, reduced: still } = live.current;
      const a = activeRef.current;
      const screen = layer.current?.getBoundingClientRect();
      const barTop = bars.current?.getBoundingClientRect().top ?? 0;
      const row = screen ? shownRow(cards[a].id, screen, barTop + 56 * zoom.current) : null;
      returnTo.current = row ?? open.from;
      // A close mid-swipe starts from the card's own place
      if (Math.abs(s.get() - geo.current.snaps[a]) > 0.5) s.set(geo.current.snaps[a]);
      const phaseWas = phaseRef.current;
      setPhase('closing');
      if (still) {
        fadeAll(() => benefitDetails.done());
        return;
      }
      sidesOut();
      if (phaseWas === 'opening') {
        // Still growing: turn straight round, back into the row it grew from
        run(0);
        return;
      }
      if (!row) {
        const enter = slots.current[a]?.enter;
        const t = toMotion(tune.inPlace.motion);
        const fades = [scrim.current, blur.current].filter((e): e is HTMLDivElement => !!e).map((el) => animate(el, { opacity: 0 }, t));
        Promise.all([...(enter ? [animate(enter, { opacity: 0, scale: tune.inPlace.shrink }, t)] : []), ...fades]).then(
          () => benefitDetails.done(),
          () => benefitDetails.done(),
        );
        return;
      }
      measureMorph(row, a);
      const m = morph.current;
      const d = drag.get();
      scrimFrom.current = 1;
      if (m && d !== 0) {
        const pulled = draggedRect(m.to, d, tune.drag.shrink, tune.drag.over);
        morph.current = { ...m, to: pulled.rect, toRadius: m.toRadius * pulled.scale };
        scrimFrom.current = 1 - tune.drag.scrimFade * clamp01(Math.max(0, d) / Math.max(1, tune.drag.distance));
      }
      drag.set(0);
      progress.current = 1;
      landed.current = true;
      apply(1);
      showMorph(true);
      const span = m ? Math.max(Math.abs(m.to.h - m.from.h), 100) : 400;
      run(0, flick > 0 ? -Math.min(4, flick / span) : undefined);
    },
    [s, drag, open.from, sidesOut, run, measureMorph, apply, showMorph, fadeAll],
  );

  // ── Open ────────────────────────────────────────────────────────────────────────────

  // The first frame sits exactly on the row, before the browser paints
  useLayoutEffect(() => {
    measureRow();
    drawTrack(s.get());
    const offTrack = s.on('change', drawTrack);
    const offDrag = drag.on('change', (d) => void applyPull(d));
    const still = live.current.reduced;
    if (still) {
      // Opacity only: the whole row fades in where it rests, the tapped row left in place
      const t = { duration: (live.current.tune.fadeMs / 1000) * timeScale.get(), ease: 'linear' as const };
      const els = [stage.current, scrim.current].filter((e): e is HTMLDivElement => !!e);
      Promise.all(els.map((el) => animate(el, { opacity: [0, 1] }, t))).then(() => {
        if (closing.current) return;
        landed.current = true;
        setPhase('open');
      });
    } else {
      measureMorph(open.from, start);
      apply(0);
      showMorph(true);
      run(1);
    }
    slots.current[start]?.cta?.focus({ preventScroll: true });
    // The page behind (the scroller, the app bar, the bars) takes no taps, focus or keys while the row is up. Set a
    // frame later: making the whole page inert restyles it, which would land on the grow's first frame. The other cards
    // are laid out the frame after that, as a low-priority update, while the browser plays the grow on its own.
    const behind = [...(layer.current?.parentElement?.children ?? [])].filter((el): el is HTMLElement => el !== layer.current && el instanceof HTMLElement);
    const was = behind.map((el) => el.inert);
    let locked = false;
    let raf = requestAnimationFrame(() => {
      locked = true;
      for (const el of behind) el.inert = true;
      // With reduced motion every card is laid out from the start
      if (!still) raf = requestAnimationFrame(() => startTransition(() => setRing(1)));
    });
    const anims = sideAnims.current;
    return () => {
      offTrack();
      offDrag();
      cancelAnimationFrame(raf);
      for (const a of current.current?.anims ?? []) a.cancel();
      current.current = null;
      trackAnim.current?.stop();
      dragAnim.current?.stop();
      anims.forEach((a) => a.stop());
      if (locked) behind.forEach((el, i) => (el.inert = was[i]));
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // More cards laid out: in place, hidden, then sliding in on the side cards' timing from the tap; then the next ring
  useLayoutEffect(() => {
    if (!ring || live.current.reduced) return;
    measureRow();
    drawTrack(s.get());
    if (phaseRef.current === 'closing') {
      slots.current.forEach((el, i) => {
        if (i !== activeRef.current && el.enter && !sideAnims.current.has(i)) el.enter.style.opacity = '0';
      });
    } else sidesIn((performance.now() - openedAt.current) / timeScale.get());
    if (ring >= n) return;
    const raf = requestAnimationFrame(() => startTransition(() => setRing(n)));
    return () => cancelAnimationFrame(raf);
  }, [ring]); // eslint-disable-line react-hooks/exhaustive-deps

  // Closed: focus goes back to the row (shown again by now)
  useEffect(() => () => void (closing.current && returnTo.current.focus({ preventScroll: true })), []);

  // A new card in focus: focus follows it, out of the card that has just become a side card
  useEffect(() => {
    const el = slots.current[active]?.cta;
    const at = document.activeElement;
    if (el && !closing.current && (!at || at === document.body || !slots.current[active]?.lift?.contains(at))) el.focus({ preventScroll: true });
  }, [active]);

  // The phone's width or the preview's fit changed while open: lay the row out again, the card in focus in its place
  const fitKey = `${fit.k} ${fit.layoutWidth}`;
  const fitWas = useRef(fitKey);
  useLayoutEffect(() => {
    const redo = () => {
      if (closing.current) return;
      measureRow();
      trackAnim.current?.stop();
      s.set(geo.current.snaps[activeRef.current]);
      drawTrack(s.get());
      if (phaseRef.current === 'opening') {
        measureMorph(open.from, activeRef.current);
        if (current.current) run(target.current);
        else apply(progress.current);
      }
    };
    if (fitWas.current !== fitKey) {
      fitWas.current = fitKey;
      redo();
    }
    window.addEventListener('resize', redo);
    return () => window.removeEventListener('resize', redo);
  }, [fitKey, measureRow, drawTrack, measureMorph, run, apply, s, open.from]);

  // A dial changed while open (blur): follow it
  useEffect(() => {
    if (tune.blur !== 'always' && blur.current) blur.current.style.opacity = '';
    if (tune.blur !== 'landed') setBlurred(false);
    else if (phaseRef.current === 'open' && !reduced) setBlurred(true);
  }, [tune.blur, reduced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && phaseRef.current === 'open') {
        e.preventDefault();
        const i = Math.min(n - 1, Math.max(0, activeRef.current + (e.key === 'ArrowRight' ? 1 : -1)));
        if (i !== activeRef.current) goTo(i, 'step');
      } else if (e.key === 'Tab') {
        // Tab stays in the card in focus: its one button (Okay, Got It)
        const card = slots.current[activeRef.current]?.lift;
        const stops = card ? [...card.querySelectorAll<HTMLElement>('button')] : [];
        const first = stops[0];
        const last = stops[stops.length - 1];
        const at = document.activeElement;
        if (!first || !last || !card) return;
        const inside = card.contains(at);
        if (e.shiftKey ? at === first || !inside : at === last || !inside) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close, goTo, n]);

  // ── The finger on the row ───────────────────────────────────────────────────────────

  const gesture = useRef<Gesture | null>(null);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Taps on the buttons stay taps; the row only moves once the card has landed
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]');
    if (!el || closing.current || phaseRef.current !== 'open') return;
    if ((e.target as HTMLElement).closest('button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Caught mid-settle: the row stops where it is, under the finger (a pull springing back is caught once the finger
    // pulls again)
    trackAnim.current?.stop();
    zoom.current = (probe.current?.getBoundingClientRect().width ?? 100) / 100 || 1;
    gesture.current = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      s0: s.get(),
      d0: drag.get(),
      from: activeRef.current,
      slot: Number(el.dataset.slot),
      el,
      axis: null,
      samples: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }],
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g0 = gesture.current;
    if (!g0 || g0.id !== e.pointerId) return;
    const z = zoom.current * place.current.fit;
    const dx = (e.clientX - g0.x0) / zoom.current;
    const dy = (e.clientY - g0.y0) / zoom.current;
    if (!g0.axis) {
      // A tap, not a swipe, until it has moved a little; then it goes the way it went (down only on the card in focus)
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      g0.axis = Math.abs(dy) > Math.abs(dx) && g0.slot === activeRef.current ? 'y' : 'x';
      g0.el.setPointerCapture(e.pointerId);
      if (g0.axis === 'y') {
        // Caught mid spring-back: the pull carries on from where the card is now
        dragAnim.current?.stop();
        g0.d0 = drag.get() - dy;
        setBlurred(false);
      }
    }
    g0.samples.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
    while (g0.samples.length > 2 && e.timeStamp - g0.samples[0].t > 80) g0.samples.shift();
    if (g0.axis === 'x') s.set(edgeBand(g0.s0 - (e.clientX - g0.x0) / z, geo.current.max, live.current.tune.carousel.edge));
    else drag.set(g0.d0 + dy);
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g0 = gesture.current;
    if (!g0 || g0.id !== e.pointerId) return;
    gesture.current = null;
    const { tune } = live.current;
    const cancelled = e.type === 'pointercancel';
    if (!g0.axis) {
      // A tap on a side card brings it into focus; a tap on the card in focus leaves it (settling if it was caught)
      if (!cancelled && g0.slot !== activeRef.current) goTo(g0.slot, 'step');
      else goTo(nearest(s.get(), geo.current.snaps), 'swipe');
      return;
    }
    const first = g0.samples[0];
    const last = g0.samples[g0.samples.length - 1];
    const dt = (last.t - first.t) / 1000;
    const z = zoom.current;
    if (g0.axis === 'x') {
      // The row's own speed (content px a second): the finger going left scrolls on to the later cards
      const v = cancelled || dt <= 0 ? 0 : -((last.x - first.x) / (z * place.current.fit) / dt);
      goTo(swipeTarget(s.get(), v, geo.current.snaps, g0.from, tune.carousel.perSwipe, tune.carousel.carry), 'swipe', v);
      return;
    }
    const v = dt > 0 ? (last.y - first.y) / z / dt : 0; // content px a second, down is positive
    if (!cancelled && dragCloses(drag.get(), v, tune.drag.distance, tune.drag.flick)) close(Math.max(0, v));
    else {
      const back = animate(drag, 0, toMotion(tune.drag.back));
      dragAnim.current = back;
      back.then(() => {
        if (dragAnim.current === back && !closing.current && live.current.tune.blur === 'landed' && !live.current.reduced) setBlurred(true);
      });
    }
  };

  const tapScrim = () => {
    if (!gesture.current) close();
  };

  const card = cards[active];
  return (
    <div ref={layer} className={s_.layer} style={{ '--scrim-blur': `${tune.scrimBlur}px`, '--blur-ms': `${tune.blurMs * timeScale.get()}ms` } as CSSProperties}>
      {/* Figma's blur under the scrim: after the card lands, all the way, or not at all (Scrim blur; Off by default) */}
      {tune.blur === 'off' ? null : (
        <div ref={blur} className={`${s_.blur} ${tune.blur === 'always' ? s_.blurAlways : blurred ? s_.blurOn : ''}`} aria-hidden="true" />
      )}
      <div ref={scrim} className={s_.scrim} onClick={tapScrim} aria-hidden="true" />
      <div ref={probe} className={s_.probe} aria-hidden="true" />
      <div ref={bars} className={s_.bars} aria-hidden="true" />
      <div
        ref={stage}
        className={s_.stage}
        role="dialog"
        aria-modal="true"
        aria-roledescription="carousel"
        aria-labelledby={`benefit-details-title-${card.id}`}
        aria-describedby={`benefit-details-text-${card.id}`}
        data-phase={phase}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div ref={track} className={s_.track}>
          {cards.map((c, i) => {
            const el = slots.current[i];
            const focus = i === active;
            if (Math.abs(i - start) > ring) return null;
            return (
              <div
                key={c.id}
                className={s_.slot}
                style={{ left: g.left[i], width: g.card }}
                data-slot={i}
                data-benefit-card={c.id}
                data-active={focus || undefined}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${n}`}
                aria-hidden={focus ? undefined : true}
              >
                <div ref={(e) => void (el.lift = e)} className={s_.lift}>
                  <div ref={(e) => void (el.enter = e)} className={s_.enter}>
                    <div ref={(e) => void (el.bandTop = e)} className={`${s_.band} ${s_.bandTop}`} aria-hidden="true" />
                    <div ref={(e) => void (el.bandMid = e)} className={`${s_.band} ${s_.bandMid}`} aria-hidden="true" />
                    <div ref={(e) => void (el.bandBottom = e)} className={`${s_.band} ${s_.bandBottom}`} aria-hidden="true" />
                    <div ref={(e) => void (el.whiteTop = e)} className={`${s_.white} ${s_.whiteTop}`} aria-hidden="true" />
                    <div ref={(e) => void (el.whiteBottom = e)} className={`${s_.white} ${s_.whiteBottom}`} aria-hidden="true" />
                    <CardFace
                      details={c.details}
                      id={c.id}
                      inert={!focus}
                      sync={focus}
                      onClose={() => close()}
                      refs={{
                        cta: (e) => void (el.cta = e),
                        frame: (e) => void (el.frame = e),
                        picture: (e) => void (el.picture = e),
                        content: (e) => void (el.content = e),
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {/* The grow and the shrink: the row's face and a copy of the card in focus on one white surface (aria-hidden; the
          card in the row holds focus) */}
      <div ref={box} className={s_.box} aria-hidden="true" inert>
        <div ref={shadow} className={s_.shadow} />
        <div ref={surface} className={s_.surface} data-surface="">
          <div ref={rowFace} className={`${rowClasses.row} ${s_.rowFace}`}>
            <RowFace benefit={card} still />
          </div>
          <div ref={cardFace} className={s_.morphCard}>
            <CardFace details={card.details} sync refs={{ picture: (e) => void (picture.current = e) }} />
          </div>
        </div>
      </div>
    </div>
  );
}

type FaceRefs = {
  cta?: (el: HTMLButtonElement | null) => void;
  frame?: (el: HTMLDivElement | null) => void;
  content?: (el: HTMLDivElement | null) => void;
  picture?: (el: HTMLImageElement | null) => void;
};

/**
 * A card's face (Figma 3282:30599, 294 × 572): the picture's frame takes what the copy leaves (12 all round, radius 16),
 * then the title, the text and the button. With an `id`, it is the card in the row (its title and text name the
 * dialog); without, the grow's copy.
 */
function CardFace({ details, id, inert, sync, onClose, refs }: { details: Details; id?: string; inert?: boolean; sync?: boolean; onClose?: () => void; refs: FaceRefs }) {
  const ids = id ? { title: `benefit-details-title-${id}`, text: `benefit-details-text-${id}` } : null;
  return (
    <div className={s_.card} inert={inert}>
      <div className={s_.media}>
        {/* A picture that sits in its frame shows the frame's own colour round it (a token in global.css) */}
        <div ref={refs.frame} className={s_.frame} style={details.image.ground ? { background: details.image.ground } : undefined}>
          <img
            ref={refs.picture}
            className={details.image.short !== undefined ? s_.pictureInset : s_.picture}
            src={details.image.src}
            srcSet={details.image.srcSet}
            sizes={pictureSizes(details.image.width)}
            width={details.image.width}
            height={details.image.height}
            alt=""
            decoding={sync ? 'sync' : 'async'}
            draggable={false}
          />
        </div>
      </div>
      <div ref={refs.content} className={s_.content}>
        <div className={s_.copy}>
          <h2 id={ids?.title} className={s_.title}>
            {details.title}
          </h2>
          <p id={ids?.text} className={s_.text}>
            {details.text}
          </p>
        </div>
        <button ref={refs.cta} type="button" className={s_.cta} onClick={onClose} tabIndex={id ? undefined : -1}>
          {details.cta}
        </button>
      </div>
    </div>
  );
}
