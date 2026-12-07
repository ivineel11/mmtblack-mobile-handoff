import { useRef, type ReactNode } from 'react';
import { useDialKit, type DialConfig, type TransitionConfig } from 'dialkit';
import { MOTION, type Transition } from '../spec/motion';
import { DEVICE_WIDTHS, PREVIEW, SLOW, TuningScope, defaultLoadingMode, loadMs, type Tuning } from '../motion/tuning';

/**
 * Inspect build only: the DialKit panel. Every control starts from src/spec/motion.ts (what each one does is written
 * there), and the panel's values replace the spec's while it is open, so any value can be tuned live and copied back
 * into the spec. The intro's clips are on the timeline dock (src/dev/introTimeline.tsx).
 *
 * Labels, ranges and persist ids are as they were tuned in, so a browser's saved tuning still applies. Never change a
 * persist id as part of a fix: that wipes the saved tuning.
 */

const M = MOTION;
// v1 (2026-11-25): first mobile defaults. Values saved in a browser under the same ids win over the defaults (except a
// default changed in the spec, src/dev/freshDefaults.ts)
const persist = (id: string) => ({ id: `mmtblack-mobile:${id}:v1`, persist: true as const });
const ms = (s: number) => Math.round(s * 1000);
const t = (v: Transition) => v as TransitionConfig;

const SKELETON_DIALS = {
  'Stagger ms': [ms(M.skeleton.stagger), 0, 150, 5],
  'Fade in ms': [ms(M.skeleton.fadeIn), 50, 1000, 10],
  'Fade out between ms': [ms(M.skeleton.between), 0, 800, 10],
  'Loop while loading': M.skeleton.loop,
  'Card panel %': [M.skeleton.panel, 0, 100, 1],
  'Hand-off': {
    type: 'select',
    options: [
      { value: 'section', label: 'Each part as it comes in' },
      { value: 'together', label: 'All at once' },
    ],
    default: M.skeleton.handoff,
  },
  // Keeps the Brand, Sections, Numbers and floating button clips pinned to the skeleton's Fade out as it moves
  'Page enters': {
    type: 'select',
    options: [
      { value: 'fading', label: 'As it fades out' },
      { value: 'gone', label: 'Once it has gone' },
      { value: 'manual', label: 'Manual' },
    ],
    default: M.skeleton.entry,
  },
  'Then wait ms': [M.skeleton.wait, 0, 1000, 10],
} satisfies DialConfig;

function useAllDials(onAction: (path: string) => void) {
  const playback = useDialKit(
    'Playback',
    {
      'Replay intro': { type: 'action' },
      'Replay entry': { type: 'action' },
      'Slow motion': [SLOW, 1, 6, 0.5],
      // As on timeline: the intro plays the script as it is. Simulate load: the skeleton behaves as on a real load of
      // Load time. Real load: it follows the page's own loading (fonts and first-screen images), as the live site does
      Loading: {
        type: 'select',
        options: [
          { value: 'scripted', label: 'As on timeline' },
          { value: 'real', label: 'Simulate load' },
          { value: 'page', label: 'Real load' },
        ],
        default: defaultLoadingMode,
      },
      'Simulated load': {
        _collapsed: loadMs === null,
        'Load time ms': [loadMs ?? M.loading.load, 0, 8000, 50],
        'Real load at least Load time': M.loading.hold,
        'Show loader after ms': [M.loading.showAfter, 0, 1000, 10],
        'Minimum on screen ms': [M.loading.minShown, 0, 3000, 50],
        'Finish speed': [M.loading.finishRate, 1, 4, 0.25],
      },
    },
    { onAction, defaultCollapsed: true },
  );

  const preview = useDialKit(
    'Preview',
    {
      'Phone width': {
        type: 'select',
        options: DEVICE_WIDTHS.map((w) => ({ value: String(w), label: `${w} px` })),
        default: String(PREVIEW.width),
      },
      'Phone height': [PREVIEW.height, 560, 1000, 1],
      'Grow with width': [PREVIEW.grow, 0, 1, 0.05],
      'Phone bars': {
        type: 'select',
        options: [
          { value: 'auto', label: 'Auto' },
          { value: 'show', label: 'Show' },
          { value: 'hide', label: 'Hide' },
        ],
        default: PREVIEW.bars,
      },
      'Fit to window': PREVIEW.fit,
    },
    { ...persist('preview'), defaultCollapsed: true },
  );

  const skeleton = useDialKit('Skeleton', SKELETON_DIALS, { ...persist('skeleton'), defaultCollapsed: true });

  const stagger = useDialKit(
    'Stagger',
    {
      'Brand lines ms': [M.stagger.brand, 0, 300, 5],
      'Sections ms': [M.stagger.sections, 0, 400, 5],
      'Numbers ms': [M.stagger.numbers, 0, 400, 5],
    },
    { ...persist('stagger'), defaultCollapsed: true },
  );

  const numbers = useDialKit(
    'Numbers',
    {
      'Roll up': M.numbersOn,
      Style: {
        type: 'select',
        options: [
          { value: 'roll', label: 'Roll digits' },
          { value: 'count', label: 'Count up' },
        ],
        default: M.numbers,
      },
    },
    { ...persist('numbers'), defaultCollapsed: true },
  );

  const appBar = useDialKit(
    'App bar',
    {
      'Fill from px': [M.appBar.fillFrom, 0, 200, 1],
      'Fill to px': [M.appBar.fillTo, 0, 300, 1],
      'Title shows': {
        type: 'select',
        options: [
          { value: 'scroll', label: 'Follows scroll' },
          { value: 'point', label: 'Plays at point' },
        ],
        default: M.appBar.title,
      },
      'Title point px': [M.appBar.point, -120, 200, 1],
      'Title distance px': [M.appBar.distance, 4, 120, 1],
      'Title motion': t(M.appBar.motion),
      'Title rise px': [M.appBar.rise, 0, 24, 1],
      'Title blur px': [M.appBar.blur, 0, 4, 0.5],
    },
    { ...persist('app-bar'), defaultCollapsed: true },
  );

  const press = useDialKit(
    'Press and hover',
    {
      'Press scale': [M.press.scale, 0.9, 1, 0.005],
      'Press ms': [M.press.ms, 0, 600, 10],
      'Row press opacity': [M.press.rowOpacity, 0.2, 1, 0.05],
      'Earnings card press': M.press.earnPress,
      'Arrow nudge px': [M.press.nudge, 0, 10, 0.5],
      'Nudge ms': [M.press.nudgeMs, 0, 600, 10],
      'Colour ms': [M.press.colourMs, 0, 600, 10],
    },
    { ...persist('press'), defaultCollapsed: true },
  );

  const moreList = useDialKit(
    'View more benefits',
    {
      Open: t(M.more.open),
      Close: t(M.more.close),
      'Rows in': {
        _collapsed: true,
        Motion: t(M.more.rows.motion),
        'Delay ms': [M.more.rows.delay, 0, 400, 10],
        'Stagger ms': [M.more.rows.step, 0, 200, 5],
        Rise: [M.more.rows.rise, 0, 32, 1],
        Blur: [M.more.rows.blur, 0, 8, 0.5],
      },
      'Rows out ms': [M.more.outMs, 0, 400, 10],
      'Reduced motion fade ms': [M.more.fadeMs, 0, 600, 10],
    },
    { ...persist('more-benefits'), defaultCollapsed: true },
  );

  const D = M.details;
  const details = useDialKit(
    'Benefit details',
    {
      Open: t(D.open),
      Close: t(D.close),
      'Cross-fade': {
        _collapsed: true,
        'Row out by': [D.rowOut, 0.05, 1, 0.01],
        'Card in from': [D.cardFrom, 0, 1, 0.01],
        'Card in by': [D.cardTo, 0.05, 1, 0.01],
        'Picture zoom': [D.zoom, 1, 1.3, 0.01],
      },
      'Drag to close': {
        _collapsed: true,
        'Close after px': [D.drag.distance, 20, 300, 1],
        'Flick px/s': [D.drag.flick, 100, 3000, 10],
        Shrink: [D.drag.shrink, 0, 0.3, 0.01],
        'Shrink over px': [D.drag.over, 40, 600, 10],
        'Scrim fade': [D.drag.scrimFade, 0, 1, 0.01],
        'Spring back': t(D.drag.back),
      },
      'Scrim blur px': [D.scrimBlur, 0, 16, 0.5],
      'Scrim blur': {
        type: 'select',
        options: [
          { value: 'landed', label: 'After it lands' },
          { value: 'always', label: 'Throughout' },
          { value: 'off', label: 'Off' },
        ],
        default: D.blur,
      },
      'Blur fade ms': [D.blurMs, 0, 600, 10],
      'Reduced motion fade ms': [D.fadeMs, 0, 600, 10],
      Carousel: {
        _collapsed: true,
        'Swipe settle': t(D.carousel.settle),
        Step: t(D.carousel.step),
        'Flick carry': [D.carousel.carry, 0.99, 0.999, 0.0005],
        'Cards per swipe': [D.carousel.perSwipe, 1, 5, 1],
        'Edge give px': [D.carousel.edge, 0, 200, 1],
        'Reduced motion settle ms': [D.carousel.reducedMs, 0, 600, 10],
      },
      'Side cards': {
        _collapsed: true,
        'Delay ms': [D.sides.delay, 0, 600, 10],
        'Stagger ms': [D.sides.step, 0, 200, 5],
        Motion: t(D.sides.motion),
        'Slide px': [D.sides.slide, 0, 48, 1],
        'Out ms': [D.sides.outMs, 0, 400, 10],
      },
      'Close in place': {
        _collapsed: true,
        Motion: t(D.inPlace.motion),
        Shrink: [D.inPlace.shrink, 0.8, 1, 0.01],
      },
    },
    { ...persist('benefit-details'), defaultCollapsed: true },
  );

  const S = M.backdrop.sheen;
  const backdrop = useDialKit(
    'Backdrop',
    {
      'Liquid sheen': {
        _collapsed: true,
        Moving: M.backdrop.sheenMoving,
        Speed: [S.speed, 0, 1.5, 0.01],
        'Pattern width': [S.scaleX, 0.5, 8, 0.1],
        'Pattern height': [S.scaleY, 0.5, 10, 0.1],
        Warp: [S.warp, 0, 4, 0.05],
        'Highlight threshold': [S.highlight, 0.3, 0.98, 0.01],
        'Shadow threshold': [S.shadow, 0.02, 0.7, 0.01],
        'Shadow strength': [S.shadowStrength, 0, 1.5, 0.01],
        Softness: [S.blur, 0, 20, 0.5],
        'Fade out at %': [Math.round(S.fade * 100), 20, 100, 1],
        Ground: { type: 'color', default: S.base },
        'Shadow tint': { type: 'color', default: S.low },
        Highlight: { type: 'color', default: S.high },
      },
    },
    { ...persist('backdrop'), defaultCollapsed: true },
  );

  const F = M.fab;
  const A = F.arrow;
  const fab = useDialKit(
    'Floating button',
    {
      'Top px': [F.top, 0, 200, 1],
      'Comes back times': [F.returns, 0, 10, 1],
      Away: t(F.away),
      Back: t(F.back),
      'Away px': [F.awayPx, 0, 120, 1],
      'Label in from': [F.labelFrom, 0, 1, 0.01],
      'Label in by': [F.labelTo, 0, 1, 0.01],
      'Scroll to benefits': t(F.scroll),
      'Lands under app bar px': [F.landing, 0, 120, 1],
      Arrow: {
        _collapsed: true,
        'Starts after open ms': [A.startMs, 0, 6000, 50],
        'Distance px': [A.distance, 0, 8, 0.25],
        Down: t(A.down),
        'Hold ms': [A.holdMs, 0, 1000, 10],
        Up: t(A.up),
        'Rest ms': [A.restMs, 0, 3000, 10],
        Style: {
          type: 'select' as const,
          options: [
            { value: 'shaft', label: 'Around the shaft' },
            { value: 'twist', label: 'Ribbon twist' },
            { value: 'mirror', label: 'Mirror flap' },
          ],
          default: A.style,
        },
        Spin: t(A.spin),
        'Spin starts at ms': [A.spinAtMs, 0, 1500, 10],
        Turns: [A.turns, 0.5, 4, 0.5],
        'Right stem delay ms': [A.staggerMs, 0, 600, 10],
        'Back fade': [A.backFade, 0, 0.8, 0.05],
        'Edge-on width': [A.edgeOn, 0, 1, 0.05],
        Direction: {
          type: 'select' as const,
          options: [
            { value: 'forward', label: 'Left stem toward you' },
            { value: 'reverse', label: 'Right stem toward you' },
          ],
          default: A.direction === -1 ? 'reverse' : 'forward',
        },
        'Perspective px': [A.perspective, 12, 240, 1],
        'Camera tilt °': [A.tilt, 0, 60, 1],
      },
    },
    { ...persist('floating-button'), defaultCollapsed: true },
  );

  return { playback, preview, skeleton, numbers, stagger, appBar, press, moreList, details, backdrop, fab };
}

const pick = <T extends string>(v: unknown, options: readonly T[], d: T): T => (options.includes(v as T) ? (v as T) : d);
const tr = (v: unknown) => v as Transition;

/** The panel's values in the shape the page reads (the spec's) */
function normalise(d: ReturnType<typeof useAllDials>): Tuning {
  const { playback: p, preview: pv, skeleton: sk, numbers: nb, stagger: sg, appBar: ab, press: pr, moreList: ml, details: bd, backdrop: bk, fab: fb } = d;
  return {
    slow: p['Slow motion'],
    loading: {
      mode: pick(p.Loading, ['real', 'page', 'scripted'] as const, 'scripted'),
      load: p['Simulated load']['Load time ms'],
      showAfter: p['Simulated load']['Show loader after ms'],
      minShown: p['Simulated load']['Minimum on screen ms'],
      finishRate: p['Simulated load']['Finish speed'],
      hold: p['Simulated load']['Real load at least Load time'],
    },
    preview: {
      width: Number(pick(pv['Phone width'], DEVICE_WIDTHS.map(String), '360')),
      height: pv['Phone height'],
      grow: pv['Grow with width'],
      bars: pick(pv['Phone bars'], ['auto', 'show', 'hide'] as const, 'auto'),
      fit: pv['Fit to window'],
    },
    skeleton: {
      stagger: sk['Stagger ms'] / 1000,
      fadeIn: sk['Fade in ms'] / 1000,
      ease: M.skeleton.ease,
      between: sk['Fade out between ms'] / 1000,
      loop: sk['Loop while loading'],
      panel: sk['Card panel %'],
      handoff: pick(sk['Hand-off'], ['section', 'together'] as const, 'section'),
      entry: pick(sk['Page enters'], ['fading', 'gone', 'manual'] as const, 'fading'),
      wait: sk['Then wait ms'],
    },
    stagger: {
      brand: sg['Brand lines ms'],
      sections: sg['Sections ms'],
      numbers: sg['Numbers ms'],
    },
    numbers: pick(nb.Style, ['roll', 'count'] as const, 'roll'),
    numbersOn: nb['Roll up'],
    appBar: {
      fillFrom: ab['Fill from px'],
      fillTo: ab['Fill to px'],
      title: pick(ab['Title shows'], ['scroll', 'point'] as const, 'scroll'),
      point: ab['Title point px'],
      distance: ab['Title distance px'],
      motion: tr(ab['Title motion']),
      rise: ab['Title rise px'],
      blur: ab['Title blur px'],
    },
    press: {
      scale: pr['Press scale'],
      ms: pr['Press ms'],
      rowOpacity: pr['Row press opacity'],
      earnPress: pr['Earnings card press'],
      nudge: pr['Arrow nudge px'],
      nudgeMs: pr['Nudge ms'],
      colourMs: pr['Colour ms'],
    },
    more: {
      open: tr(ml.Open),
      close: tr(ml.Close),
      rows: {
        motion: tr(ml['Rows in'].Motion),
        delay: ml['Rows in']['Delay ms'],
        step: ml['Rows in']['Stagger ms'],
        rise: ml['Rows in'].Rise,
        blur: ml['Rows in'].Blur,
      },
      outMs: ml['Rows out ms'],
      fadeMs: ml['Reduced motion fade ms'],
    },
    details: {
      open: tr(bd.Open),
      close: tr(bd.Close),
      rowOut: bd['Cross-fade']['Row out by'],
      cardFrom: bd['Cross-fade']['Card in from'],
      cardTo: bd['Cross-fade']['Card in by'],
      zoom: bd['Cross-fade']['Picture zoom'],
      drag: {
        distance: bd['Drag to close']['Close after px'],
        flick: bd['Drag to close']['Flick px/s'],
        shrink: bd['Drag to close'].Shrink,
        over: bd['Drag to close']['Shrink over px'],
        scrimFade: bd['Drag to close']['Scrim fade'],
        back: tr(bd['Drag to close']['Spring back']),
      },
      scrimBlur: bd['Scrim blur px'],
      blur: pick(bd['Scrim blur'], ['landed', 'always', 'off'] as const, 'landed'),
      blurMs: bd['Blur fade ms'],
      fadeMs: bd['Reduced motion fade ms'],
      carousel: {
        settle: tr(bd.Carousel['Swipe settle']),
        step: tr(bd.Carousel.Step),
        carry: bd.Carousel['Flick carry'],
        perSwipe: bd.Carousel['Cards per swipe'],
        edge: bd.Carousel['Edge give px'],
        reducedMs: bd.Carousel['Reduced motion settle ms'],
      },
      sides: {
        delay: bd['Side cards']['Delay ms'],
        step: bd['Side cards']['Stagger ms'],
        motion: tr(bd['Side cards'].Motion),
        slide: bd['Side cards']['Slide px'],
        outMs: bd['Side cards']['Out ms'],
      },
      inPlace: { motion: tr(bd['Close in place'].Motion), shrink: bd['Close in place'].Shrink },
    },
    backdrop: {
      sheenMoving: bk['Liquid sheen'].Moving,
      sheen: {
        speed: bk['Liquid sheen'].Speed,
        scaleX: bk['Liquid sheen']['Pattern width'],
        scaleY: bk['Liquid sheen']['Pattern height'],
        warp: bk['Liquid sheen'].Warp,
        highlight: bk['Liquid sheen']['Highlight threshold'],
        shadow: bk['Liquid sheen']['Shadow threshold'],
        shadowStrength: bk['Liquid sheen']['Shadow strength'],
        blur: bk['Liquid sheen'].Softness,
        fade: bk['Liquid sheen']['Fade out at %'] / 100,
        base: bk['Liquid sheen'].Ground,
        low: bk['Liquid sheen']['Shadow tint'],
        high: bk['Liquid sheen'].Highlight,
      },
    },
    fab: {
      top: fb['Top px'],
      returns: fb['Comes back times'],
      away: tr(fb.Away),
      back: tr(fb.Back),
      awayPx: fb['Away px'],
      labelFrom: fb['Label in from'],
      labelTo: fb['Label in by'],
      scroll: tr(fb['Scroll to benefits']),
      landing: fb['Lands under app bar px'],
      arrow: {
        startMs: fb.Arrow['Starts after open ms'],
        distance: fb.Arrow['Distance px'],
        down: tr(fb.Arrow.Down),
        holdMs: fb.Arrow['Hold ms'],
        up: tr(fb.Arrow.Up),
        restMs: fb.Arrow['Rest ms'],
        style: pick(fb.Arrow.Style, ['shaft', 'twist', 'mirror'] as const, 'shaft'),
        spin: tr(fb.Arrow.Spin),
        spinAtMs: fb.Arrow['Spin starts at ms'],
        turns: fb.Arrow.Turns,
        staggerMs: fb.Arrow['Right stem delay ms'],
        backFade: fb.Arrow['Back fade'],
        edgeOn: fb.Arrow['Edge-on width'],
        direction: fb.Arrow.Direction === 'reverse' ? (-1 as const) : (1 as const),
        perspective: fb.Arrow['Perspective px'],
        tilt: fb.Arrow['Camera tilt °'],
      },
    },
  };
}

/** Inspect build: the page reads the panel's values */
export function DialTuningProvider({ children }: { children: ReactNode }) {
  const actions = useRef<((path: string) => void) | null>(null);
  const dials = useAllDials((path) => actions.current?.(path));
  return (
    <TuningScope t={normalise(dials)} actions={actions}>
      {children}
    </TuningScope>
  );
}
