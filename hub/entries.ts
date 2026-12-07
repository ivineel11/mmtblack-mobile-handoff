/**
 * The hub's sixteen entries, in docs/interactions.md's order. Each one's values are read from the motion spec when the hub
 * is built, so they can't drift from the code; the words are a short summary of the spec's entry, which links from it.
 */
import {
  APP_BAR,
  BACKDROP,
  BENEFIT_DETAILS as D,
  EASE_IN_OUT,
  EASE_IN_OUT_SOFT,
  EASE_OUT,
  FLOATING_BUTTON as F,
  INTRO,
  LINEAR,
  LOADING,
  MORE_BENEFITS as M,
  NUMBERS,
  PRESS,
  SKELETON,
  STAGGER,
  type Bezier,
  type IntroClip,
  type Transition,
} from '../src/spec/motion';

export type Row = [label: string, value: string, key: string];
export type Entry = {
  n: number;
  /** The anchor of its entry in docs/interactions.md */
  anchor: string;
  title: string;
  when: string;
  figma: [label: string, node: string][];
  summary: string;
  /** hub/public/clips/<clip>-1x.mp4 and -4x.mp4 */
  clip: string;
  /** What the clip shows, when it is not the whole screen */
  clipNote?: string;
  rows: Row[];
};

// ── Formatting ──────────────────────────────────────────────────────────────────────────────────────────────────────

const same = (a: Bezier, b: Bezier) => a.every((v, i) => v === b[i]);
export const curveName = (c: Bezier) =>
  same(c, EASE_OUT) ? 'ease out' : same(c, EASE_IN_OUT) ? 'ease in-out' : same(c, EASE_IN_OUT_SOFT) ? 'soft ease in-out' : same(c, LINEAR) ? 'linear' : `cubic-bezier(${c.join(', ')})`;
const sec = (s: number) => `${+s.toFixed(3)} s`;
const ms = (v: number) => `${v} ms`;
const px = (v: number) => `${v} px`;

export function transition(t: Transition) {
  if (t.type === 'easing') return `${curveName(t.ease)}, ${sec(t.duration)}`;
  if (t.visualDuration !== undefined) return `spring, ${sec(t.visualDuration)}, bounce ${t.bounce ?? 0}`;
  return `spring, stiffness ${t.stiffness}, damping ${t.damping}, mass ${t.mass ?? 1}`;
}

function props(from: Record<string, number>, to: Record<string, number>) {
  return Object.keys(from)
    .map((k) => `${k} ${from[k]} → ${to[k]}`)
    .join(', ');
}
export const clip = (c: IntroClip) => `at ${sec(c.at)} for ${sec(c.duration)}; ${props(c.from, c.to)}; ${curveName(c.curve)}`;

// ── The entries ─────────────────────────────────────────────────────────────────────────────────────────────────────

export const ENTRIES: Entry[] = [
  {
    n: 1,
    anchor: '1-loading-the-skeleton',
    title: 'Loading: the skeleton',
    when: 'Page load',
    figma: [['Landing', '3003:34009']],
    summary:
      'Grey bones cascade in over pale cards, in reading order, and repeat while the page loads. Once loaded, the skeleton finishes its pass twice as fast, and each bone fades out as its own content comes in. The live design holds it for at least 4.9 s on every visit.',
    clip: 'loading',
    rows: [
      ['One pass', clip(INTRO.Skeleton.Loop), 'INTRO.Skeleton.Loop'],
      ['Fade out', clip(INTRO.Skeleton['Fade out']), "INTRO.Skeleton['Fade out']"],
      ['Between bones', sec(SKELETON.stagger), 'SKELETON.stagger'],
      ['Each bone fades in', `${curveName(SKELETON.ease)}, ${sec(SKELETON.fadeIn)}`, 'SKELETON.fadeIn, ease'],
      ['Between passes', sec(SKELETON.between), 'SKELETON.between'],
      ['Card behind the bones', `${SKELETON.panel}%`, 'SKELETON.panel'],
      ['Hand-over', SKELETON.handoff === 'section' ? 'each bone as its content comes in' : 'all together', 'SKELETON.handoff'],
      ['Shown at least', `${ms(LOADING.load)}${LOADING.hold ? ', on every visit' : ''}`, 'LOADING.load, hold'],
      ['Never shown for loads under', ms(LOADING.showAfter), 'LOADING.showAfter'],
      ['Once shown, at least', ms(LOADING.minShown), 'LOADING.minShown'],
      ['Last pass once loaded', `${LOADING.finishRate}× faster`, 'LOADING.finishRate'],
    ],
  },
  {
    n: 2,
    anchor: '2-the-intro-brand-and-sections',
    title: 'The intro: brand and sections',
    when: 'Once loaded',
    figma: [['Landing', '3003:34009']],
    summary:
      'The logo, name, tier and validity rise in one after another, then the five sections, each as one piece. Each fades in, rises and sharpens from a 4 px blur. Sections below the first screen enter too, so the page is complete before any scroll.',
    clip: 'intro',
    clipNote: 'Without the skeleton (?load=0)',
    rows: [
      ['Brand', clip(INTRO.Brand['Gem, name, tier, validity']), "INTRO.Brand['Gem, name, tier, validity']"],
      ['Between brand items', ms(STAGGER.brand), 'STAGGER.brand'],
      ['Sections', clip(INTRO.Sections['Spend → Compare']), "INTRO.Sections['Spend → Compare']"],
      ['Between sections', ms(STAGGER.sections), 'STAGGER.sections'],
    ],
  },
  {
    n: 3,
    anchor: '3-numbers-roll-up',
    title: 'Numbers roll up',
    when: 'Once loaded',
    figma: [['Progress card', '3003:34009']],
    summary:
      'Completed Spends, then Completed Bookings, roll each digit up to its value while its bar fills, so the number and the bar land together. The headline amount stays still.',
    clip: 'numbers',
    clipNote: 'The progress card, from the intro',
    rows: [
      ['Roll', clip(INTRO.Numbers['Spends, bookings']), "INTRO.Numbers['Spends, bookings']"],
      ['Bookings after Spends', ms(STAGGER.numbers), 'STAGGER.numbers'],
      ['Style', NUMBERS === 'roll' ? 'each digit rolls' : 'counts up', 'NUMBERS'],
    ],
  },
  {
    n: 4,
    anchor: '4-the-liquid-sheen-backdrop',
    title: 'The Liquid sheen backdrop',
    when: 'Always',
    figma: [['Landing', '3003:34009']],
    summary:
      'A soft champagne sheen drifts slowly behind the top of the page and fades into the page colour. It is a small canvas field scaled up; it pauses off screen, under an open benefit card and with reduced motion.',
    clip: 'sheen',
    clipNote: 'The top of the screen',
    rows: [
      ['Speed', String(BACKDROP.sheen.speed), 'BACKDROP.sheen.speed'],
      ['Scale', `${BACKDROP.sheen.scaleX} × ${BACKDROP.sheen.scaleY}`, 'BACKDROP.sheen.scaleX, scaleY'],
      ['Warp', String(BACKDROP.sheen.warp), 'BACKDROP.sheen.warp'],
      ['Highlight', String(BACKDROP.sheen.highlight), 'BACKDROP.sheen.highlight'],
      ['Shadow', `${BACKDROP.sheen.shadow}, strength ${BACKDROP.sheen.shadowStrength}`, 'BACKDROP.sheen.shadow, shadowStrength'],
      ['Blur', String(BACKDROP.sheen.blur), 'BACKDROP.sheen.blur'],
      ['Fades out by', `${Math.round(BACKDROP.sheen.fade * 100)}% of its height`, 'BACKDROP.sheen.fade'],
      ['Colours', `${BACKDROP.sheen.base}, ${BACKDROP.sheen.low}, ${BACKDROP.sheen.high}`, 'BACKDROP.sheen.base, low, high'],
    ],
  },
  {
    n: 5,
    anchor: '5-the-light-beam-logo',
    title: 'The light beam logo',
    when: 'Always',
    figma: [['Brand', '3003:34009']],
    summary:
      'A short video loop of light crossing the logo plays over its still, which is the loop’s first frame, so nothing jumps when it starts. Safari plays the HEVC (.mov), other browsers the WebM. With reduced motion only the still shows.',
    clip: 'logo',
    clipNote: 'The logo tile',
    rows: [['Files', 'logo-beam.mov, logo-beam.webm, logo-beam@4x.webp', 'public/assets/logo/']],
  },
  {
    n: 6,
    anchor: '6-app-bar-on-scroll',
    title: 'App bar on scroll',
    when: 'Scroll',
    figma: [
      ['Top', '3003:34009'],
      ['Scrolled', '3003:34451'],
    ],
    summary:
      'Clear over the backdrop at the top; it fills white as the page scrolls under it. Once the tier line has passed under the bar, the small logo and MMTBLACK PLATINUM fade into its middle, following the scroll, and go again on the way up.',
    clip: 'app-bar',
    rows: [
      ['White fill', `from ${px(APP_BAR.fillFrom)} to ${px(APP_BAR.fillTo)} of scroll`, 'APP_BAR.fillFrom, fillTo'],
      ['Title', APP_BAR.title === 'scroll' ? 'follows the scroll' : 'plays once past', 'APP_BAR.title'],
      ['Title fades in over', px(APP_BAR.distance), 'APP_BAR.distance'],
      ['Title rise, blur', `${px(APP_BAR.rise)}, ${px(APP_BAR.blur)}`, 'APP_BAR.rise, blur'],
    ],
  },
  {
    n: 7,
    anchor: '7-press-and-hover',
    title: 'Press and hover',
    when: 'Touch, mouse',
    figma: [],
    summary:
      'Cards and benefit rows scale down a little while pressed; links dim; the earnings tiles also tint. With a mouse, chevrons nudge right on hover. Hover applies only on devices that really hover, so a tap never leaves it stuck on.',
    clip: 'press',
    clipNote: 'The earnings tiles, pressed',
    rows: [
      ['Cards and rows, pressed', `scale ${PRESS.scale}, ${ms(PRESS.ms)}`, 'PRESS.scale, ms'],
      ['Links, pressed', `opacity ${PRESS.rowOpacity}`, 'PRESS.rowOpacity'],
      ['Earnings tiles, pressed', PRESS.earnPress, 'PRESS.earnPress'],
      ['Chevron on hover', `${px(PRESS.nudge)}, ${ms(PRESS.nudgeMs)}`, 'PRESS.nudge, nudgeMs'],
      ['Colour on hover', ms(PRESS.colourMs), 'PRESS.colourMs'],
    ],
  },
  {
    n: 8,
    anchor: '8-view-more-benefits',
    title: 'View more benefits',
    when: 'Tap',
    figma: [
      ['Closed', '3282:32933'],
      ['Open', '3282:32502'],
    ],
    summary:
      'The list grows from three rows to eight on one spring, and the sections below glide down with it. The new rows fade and rise in one after another; the chevron turns. Closing, the rows fade out together and the list shrinks back on a quicker spring.',
    clip: 'view-more',
    rows: [
      ['Open', transition(M.open), 'MORE_BENEFITS.open'],
      ['Close', transition(M.close), 'MORE_BENEFITS.close'],
      ['Rows in', transition(M.rows.motion), 'MORE_BENEFITS.rows.motion'],
      ['Rows start, between', `${ms(M.rows.delay)}, ${ms(M.rows.step)}`, 'MORE_BENEFITS.rows.delay, step'],
      ['Rows rise, blur', `${px(M.rows.rise)}, ${px(M.rows.blur)}`, 'MORE_BENEFITS.rows.rise, blur'],
      ['Rows out', ms(M.outMs), 'MORE_BENEFITS.outMs'],
      ['Reduced motion fade', ms(M.fadeMs), 'MORE_BENEFITS.fadeMs'],
    ],
  },
  {
    n: 9,
    anchor: '9-benefit-card-open',
    title: 'Benefit card: open',
    when: 'Tap a benefit row',
    figma: [
      ['Cards', '3064:5900'],
      ['Interaction', '3282:33359'],
      ['Scrim', '3282:30412'],
    ],
    summary:
      'The row grows into its card: one box travels from the row to the card on one spring, while the row’s content fades out and the card’s fades in. The cards beside it slide in. The scrim’s 4 px blur comes up only once the card has landed.',
    clip: 'card-open',
    rows: [
      ['Open', transition(D.open), 'BENEFIT_DETAILS.open'],
      ['Row content gone by', `${Math.round(D.rowOut * 100)}% of the open`, 'BENEFIT_DETAILS.rowOut'],
      ['Card content fades in', `${Math.round(D.cardFrom * 100)}% → ${Math.round(D.cardTo * 100)}%`, 'BENEFIT_DETAILS.cardFrom, cardTo'],
      ['Picture zoom', `${D.zoom} → 1`, 'BENEFIT_DETAILS.zoom'],
      ['Side cards', `${transition(D.sides.motion)}, from ${px(D.sides.slide)} out, after ${ms(D.sides.delay)} + ${ms(D.sides.step)} each`, 'BENEFIT_DETAILS.sides'],
      ['Scrim blur', `${px(D.scrimBlur)}, once ${D.blur}, over ${ms(D.blurMs)}`, 'BENEFIT_DETAILS.scrimBlur, blur, blurMs'],
      ['Reduced motion fade', ms(D.fadeMs), 'BENEFIT_DETAILS.fadeMs'],
    ],
  },
  {
    n: 10,
    anchor: '10-benefit-carousel-swipe',
    title: 'Benefit carousel: swipe',
    when: 'Swipe, arrow keys, tap a side card',
    figma: [['Interaction', '3282:33359']],
    summary:
      'The cards follow the finger 1:1; the card leaving focus shrinks as the next one grows. On release the row settles on a spring that carries the finger’s speed: a short, slow drag springs back, a flick goes on one card. A tap on a side card brings it into focus.',
    clip: 'swipe',
    rows: [
      ['Settle after a swipe', transition(D.carousel.settle), 'BENEFIT_DETAILS.carousel.settle'],
      ['Step (keys, side card)', transition(D.carousel.step), 'BENEFIT_DETAILS.carousel.step'],
      ['Flick carry', `${D.carousel.carry} per ms`, 'BENEFIT_DETAILS.carousel.carry'],
      ['Cards per swipe', String(D.carousel.perSwipe), 'BENEFIT_DETAILS.carousel.perSwipe'],
      ['Give past the ends', `up to ${px(D.carousel.edge)}`, 'BENEFIT_DETAILS.carousel.edge'],
      ['Reduced motion settle', ms(D.carousel.reducedMs), 'BENEFIT_DETAILS.carousel.reducedMs'],
    ],
  },
  {
    n: 11,
    anchor: '11-benefit-card-close',
    title: 'Benefit card: close',
    when: 'Okay, Got It, scrim, Escape, pull down',
    figma: [['Interaction', '3282:33359']],
    summary:
      'The card shrinks back into the row of the card in focus, the open in reverse on a quicker spring. Pulled down, it shrinks and the scrim lightens; let go past the distance, or flick, and it closes, otherwise it springs back. Focus returns to the row.',
    clip: 'close',
    clipNote: 'Okay, Got It; then a short pull and a long one',
    rows: [
      ['Close', transition(D.close), 'BENEFIT_DETAILS.close'],
      ['Side cards out', ms(D.sides.outMs), 'BENEFIT_DETAILS.sides.outMs'],
      ['Row out of sight', `${transition(D.inPlace.motion)}, shrink to ${D.inPlace.shrink}`, 'BENEFIT_DETAILS.inPlace'],
      ['Pull closes past', `${px(D.drag.distance)}, or a flick over ${D.drag.flick} px/s`, 'BENEFIT_DETAILS.drag.distance, flick'],
      ['Pull shrink', `${Math.round(D.drag.shrink * 100)}% over ${px(D.drag.over)}`, 'BENEFIT_DETAILS.drag.shrink, over'],
      ['Scrim lightens', String(D.drag.scrimFade), 'BENEFIT_DETAILS.drag.scrimFade'],
      ['Spring back', transition(D.drag.back), 'BENEFIT_DETAILS.drag.back'],
    ],
  },
  {
    n: 12,
    anchor: '12-floating-button-entrance',
    title: 'Floating button: entrance',
    when: 'Once loaded',
    figma: [
      ['Button', '3298:5553'],
      ['Open', '3259:20363'],
      ['Minimized', '3259:20804'],
    ],
    summary: 'It slides up from below the screen as the arrow circle, then opens on screen to Explore New Benefits a beat before the slide has settled. Its label fades in over the later part of the open.',
    clip: 'fab-entrance',
    clipNote: 'The bottom of the screen, from the intro',
    rows: [
      ['Slide in', clip(INTRO['Floating button']['Slide in']), "INTRO['Floating button']['Slide in']"],
      ['Open', clip(INTRO['Floating button'].Expand), "INTRO['Floating button'].Expand"],
      ['Label fades in', `${F.labelFrom} → ${F.labelTo} of the open`, 'FLOATING_BUTTON.labelFrom, labelTo'],
    ],
  },
  {
    n: 13,
    anchor: '13-floating-button-scroll-away-and-back',
    title: 'Floating button: scroll away and back',
    when: 'Scroll',
    figma: [['Button', '3298:5553']],
    summary:
      'Once the page scrolls, it slides down off the screen on a quick spring and comes back at the top on a softer one. It stops coming back after two returns, once a benefit row has been tapped, or after its own tap. A reload brings it back.',
    clip: 'fab-scroll',
    rows: [
      ['Leaves past', px(F.top), 'FLOATING_BUTTON.top'],
      ['Returns', `${F.returns} times`, 'FLOATING_BUTTON.returns'],
      ['Away', `${transition(F.away)}, ${px(F.awayPx)} down`, 'FLOATING_BUTTON.away, awayPx'],
      ['Back', transition(F.back), 'FLOATING_BUTTON.back'],
    ],
  },
  {
    n: 14,
    anchor: '14-floating-button-tap',
    title: 'Floating button: tap',
    when: 'Tap',
    figma: [['Button', '3298:5553']],
    summary: 'The page scrolls to Your Membership Benefits, its title landing just under the app bar, and focus moves to that title. The button leaves for the rest of the visit.',
    clip: 'fab-tap',
    rows: [
      ['Scroll', transition(F.scroll), 'FLOATING_BUTTON.scroll'],
      ['Title lands under the app bar', px(F.landing), 'FLOATING_BUTTON.landing'],
    ],
  },
  {
    n: 15,
    anchor: '15-floating-button-the-arrow-loop',
    title: 'Floating button: the arrow loop',
    when: 'While open',
    figma: [['Button', '3298:5553']],
    summary: 'A calm loop: the arrow moves down a little and back, its head turning once around the shaft in 3D, then rests before the next loop.',
    clip: 'arrow',
    clipNote: 'The button',
    rows: [
      ['Starts after the open', ms(F.arrow.startMs), 'FLOATING_BUTTON.arrow.startMs'],
      ['Down, up', `${px(F.arrow.distance)}; ${transition(F.arrow.down)} each way`, 'FLOATING_BUTTON.arrow.distance, down, up'],
      ['Hold, rest', `${ms(F.arrow.holdMs)}, ${ms(F.arrow.restMs)}`, 'FLOATING_BUTTON.arrow.holdMs, restMs'],
      ['Turn', `${F.arrow.turns} × ${F.arrow.style}, ${transition(F.arrow.spin)}`, 'FLOATING_BUTTON.arrow.turns, style, spin'],
      ['Back fade, edge-on', `${F.arrow.backFade}, ${F.arrow.edgeOn}`, 'FLOATING_BUTTON.arrow.backFade, edgeOn'],
      ['Perspective, tilt', `${F.arrow.perspective}, ${F.arrow.tilt}°`, 'FLOATING_BUTTON.arrow.perspective, tilt'],
    ],
  },
  {
    n: 16,
    anchor: '16-compare-pinned-rows',
    title: 'Compare: pinned rows',
    when: 'Scroll',
    figma: [['Landing', '3003:34009']],
    summary:
      'As the table scrolls under the app bar, its title pins 28 px under the bar, then the header row with the member’s tier, then the current category. No animation: CSS position: sticky in a div table.',
    clip: 'compare',
    rows: [['Pins', 'title at bar + 28, header + 42, category + 70', 'CompareTable.module.css']],
  },
];

/** The intro's clips, for the timeline chart: [group, name, clip, how many items, their stagger in ms] */
export const INTRO_ROWS = (Object.entries(INTRO).filter(([, v]) => typeof v === 'object') as [string, Record<string, IntroClip>][])
  .flatMap(([group, clips]) =>
    Object.entries(clips).map(([name, c]) => {
      const items = group === 'Brand' ? [4, STAGGER.brand] : group === 'Sections' ? [5, STAGGER.sections] : group === 'Numbers' ? [2, STAGGER.numbers] : [1, 0];
      return { group, name, c, items: items[0], stagger: items[1] };
    }),
  );
export { INTRO };
