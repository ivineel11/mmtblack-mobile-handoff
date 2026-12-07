/**
 * Every motion value on the mobile landing, in one place: plain data, no DialKit.
 *
 * This is the hand-off's motion spec. The page reads these values as they are (the live build has no tuning panel), and
 * the inspect build's DialKit panel and Intro timeline start from them (src/dev/). Each value is Vineel's tuning as
 * approved for v1.0; the comments say what each one does and its unit.
 *
 * Conventions
 * - Times are in milliseconds where the name ends in `Ms` or `ms`, and in seconds inside the intro timeline and inside
 *   a `Transition`. Distances are in px at the 360 design width (the page's zoom grows them with everything else).
 * - A `Transition` is either an easing (duration in s and a cubic-bezier) or a spring. A time spring has
 *   `visualDuration` (s) and `bounce` (0 = none); a physics spring has `stiffness`, `damping` and `mass`. These are
 *   Motion's (motion.dev) own transition options.
 * - Curves follow Emil Kowalski's rules: anything entering eases out, anything moving on screen eases in-out.
 */

export type Bezier = [number, number, number, number];
export type Transition =
  | { type: 'easing'; duration: number; ease: Bezier }
  | { type: 'spring'; visualDuration?: number; bounce?: number; stiffness?: number; damping?: number; mass?: number };

/** Entrances (strong ease out) */
export const EASE_OUT: Bezier = [0.23, 1, 0.32, 1];
/** Moves on screen (strong ease in-out) */
export const EASE_IN_OUT: Bezier = [0.77, 0, 0.175, 1];
/** A softer ease in-out, for longer moves: the scroll to the benefits and the arrow's turn */
export const EASE_IN_OUT_SOFT: Bezier = [0.645, 0.045, 0.355, 1];
/** Constant speed */
export const LINEAR: Bezier = [0, 0, 1, 1];

const ease = (duration: number, curve: Bezier = EASE_OUT): Transition => ({ type: 'easing', duration, ease: curve });
const spring = (visualDuration: number, bounce: number): Transition => ({ type: 'spring', visualDuration, bounce });

// ── The intro ──────────────────────────────────────────────────────────────────────────────────────────────────────
//
// One timeline, in seconds from the moment the skeleton appears. Each clip animates its properties from `from` to `to`
// between `at` and `at + duration` on its `curve`. Properties: opacity (0..1), y (px, a rise from below), blur (px),
// and three progress values (0..1): the skeleton's pass (`loop`), the numbers' roll (`count`) and the floating button
// opening (`open`).
//
// While the page loads, the skeleton loops (Loading, below). Once it has loaded, the skeleton fades out and everything
// after it plays. Brand, Sections and Numbers stagger: one clip times the first item, each later item starts
// STAGGER ms after the one before.

export type IntroClip = {
  at: number;
  duration: number;
  from: Record<string, number>;
  to: Record<string, number>;
  curve: Bezier;
};

export const INTRO = {
  duration: 7.5,
  Backdrop: {
    // The Liquid sheen is there from the start, behind the skeleton
    'Fade in': { at: 0, duration: 0.8, from: { opacity: 0 }, to: { opacity: 1 }, curve: EASE_OUT },
  },
  Skeleton: {
    // One pass of the skeleton, 0 → 1 (constant speed: the bones' own timing inside a pass is SKELETON, below). While
    // the page is still loading the pass repeats; it hands over to the page only at the end of a pass.
    Loop: { at: 0, duration: 2.5, from: { loop: 0 }, to: { loop: 1 }, curve: LINEAR },
    // The whole skeleton goes as the page comes in (an exit: quick, eased out)
    'Fade out': { at: 2.51, duration: 0.05, from: { opacity: 1 }, to: { opacity: 0 }, curve: EASE_OUT },
  },
  Brand: {
    // The logo, the member's name, the tier and the validity, one after another (STAGGER.brand)
    'Gem, name, tier, validity': { at: 2.56, duration: 0.4, from: { opacity: 0, y: 16, blur: 4 }, to: { opacity: 1, y: 0, blur: 0 }, curve: EASE_OUT },
  },
  Sections: {
    // Spend details, Earnings and Savings, Your Membership Benefits, About MMTBLACK and Compare Tier Benefits, one
    // after another (STAGGER.sections), each in one piece with nothing inside it moving
    'Spend → Compare': { at: 3.01, duration: 0.5, from: { opacity: 0, y: 50, blur: 4 }, to: { opacity: 1, y: 0, blur: 0 }, curve: EASE_OUT },
  },
  Numbers: {
    // Completed Spends, then Completed Bookings (STAGGER.numbers): each number rolls up to its value while its bar
    // fills, so the bar and the number land together. The headline amount stays still.
    'Spends, bookings': { at: 3.01, duration: 1, from: { count: 0 }, to: { count: 1 }, curve: EASE_OUT },
  },
  'Floating button': {
    // Slides up from below the screen, minimized (the 40 x 40 arrow circle)
    'Slide in': { at: 4.36, duration: 0.5, from: { opacity: 0, y: 72 }, to: { opacity: 1, y: 0 }, curve: EASE_OUT },
    // Then opens on screen to Explore New Benefits (0 = minimized, 1 = open), a beat before the slide has settled
    Expand: { at: 4.76, duration: 0.4, from: { open: 0 }, to: { open: 1 }, curve: EASE_IN_OUT },
  },
} satisfies { duration: number } & Record<string, number | Record<string, IntroClip>>;

/** How much later each item starts than the one before, in ms */
export const STAGGER = {
  /** The logo, name, tier and validity */
  brand: 90,
  /** The five sections */
  sections: 200,
  /** Completed Spends, then Completed Bookings */
  numbers: 60,
};

// ── Loading ────────────────────────────────────────────────────────────────────────────────────────────────────────

export const LOADING = {
  /** The skeleton stays at least this long on every visit, ms (Vineel chose this for the live site) */
  load: 4900,
  /** On: the page waits for `load` even when it loads sooner. Off: only as long as loading takes */
  hold: true,
  /** Loads quicker than this never show the skeleton: the page enters straight away, ms */
  showAfter: 300,
  /** Once shown, the skeleton stays at least this long, so it never flashes, ms */
  minShown: 900,
  /** Once loaded, the skeleton finishes its current pass this many times faster, then hands over */
  finishRate: 2,
};

/** The skeleton's bones inside one pass (the Skeleton · Loop clip) */
export const SKELETON = {
  /** How much later each bone starts than the one before, in reading order, s (squeezed if the pass is too short) */
  stagger: 0.05,
  /** Each bone's fade in, s */
  fadeIn: 0.6,
  /** ...on this curve */
  ease: EASE_OUT,
  /** Between passes every bone fades out together, s, before the cascade starts again */
  between: 0.3,
  /** On: the cascade repeats while the page loads. Off: one cascade, then it holds */
  loop: true,
  /** The cards behind the bones: the card surface's colour at this strength, % (0 = bones only) */
  panel: 60,
  /** 'section': each bone fades out exactly as its own content fades in. 'together': the whole skeleton fades out */
  handoff: 'section' as 'section' | 'together',
  /** When the page enters: once the skeleton has gone ('gone') or as it fades out ('fading') */
  entry: 'gone' as 'fading' | 'gone' | 'manual',
  /** ...then waits this long, ms */
  wait: 0,
};

// ── Numbers ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** How Completed Spends and Completed Bookings arrive: 'roll' rolls each digit, 'count' counts up */
export const NUMBERS = 'roll' as 'roll' | 'count';
/** Off: the numbers and bars are simply there with their card */
export const NUMBERS_ON = true;

// ── Interactions ───────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The status bar and top app bar on scroll (Figma 3003:34451): transparent over the backdrop at the top, filling white
 * as the page scrolls under them. The logo and MMTBLACK PLATINUM appear in the middle of the bar once the brand's tier
 * line has passed under it. Distances are the page's scroll in px.
 */
export const APP_BAR = {
  /** The white fill starts here... */
  fillFrom: 8,
  /** ...and is full here */
  fillTo: 56,
  /** 'scroll': the title fades in with the scroll and back out on the way up. 'point': once past, it plays on its own */
  title: 'scroll' as 'scroll' | 'point',
  /** 0 = as the bottom of MMTBLACK PLATINUM under the name passes the bar's bottom edge */
  point: 0,
  /** The title fades in over this much scroll */
  distance: 24,
  /** With title 'point': how it plays */
  motion: ease(0.3),
  /** The title rises this far as it fades in */
  rise: 8,
  /** ...and sharpens from this blur */
  blur: 2,
};

/** Touch first: cards and rows scale while pressed, links dim. Hover (a mouse) nudges chevrons and tints cards */
export const PRESS = {
  /** Cards and the benefit rows while pressed */
  scale: 0.97,
  /** ms */
  ms: 160,
  /** Links while pressed */
  rowOpacity: 0.6,
  /** The earnings cards' colour while pressed */
  earnPress: '#fff3de',
  /** Chevrons move this far right on hover, px */
  nudge: 3,
  nudgeMs: 160,
  /** Colour changes on hover, ms */
  colourMs: 150,
};

/**
 * View more benefits (Figma 3054:503 → 3064:7094): the list grows to show its other three rows and shrinks back. Its
 * height follows one spring (the sections below glide down with it); the rows fade and rise in one after another as it
 * grows and fade out together as it closes; the chevron turns with the list.
 */
export const MORE_BENEFITS = {
  open: spring(0.4, 0),
  close: spring(0.3, 0),
  rows: {
    motion: ease(0.35),
    /** After the list starts to grow, ms */
    delay: 60,
    /** ms between rows */
    step: 40,
    /** px */
    rise: 8,
    /** px */
    blur: 0,
  },
  /** Closing: the rows fade out together this fast, ms */
  outMs: 120,
  /** With reduced motion the list fades instead, ms */
  fadeMs: 200,
};

/**
 * The benefit details card (Figma 3054:2159) and its carousel (3282:33359). A tap on a benefit row grows the row into
 * its card (a container transform) over the blurred scrim; closing shrinks it back into the row. One progress drives
 * the box, the cross-fade and the scrim, so a close mid-way turns it straight round.
 */
export const BENEFIT_DETAILS = {
  open: spring(0.3, 0.2),
  close: spring(0.25, 0.2),
  /** The row's icon, title and chevron are gone by this point of the open (0..1) */
  rowOut: 0.3,
  /** The card's picture, text and button fade in from... */
  cardFrom: 0.32,
  /** ...to this point of the open (0..1) */
  cardTo: 0.5,
  /** The picture starts this much larger and settles as the card opens (1 = no zoom) */
  zoom: 1.06,
  /** Pull the card down to close it */
  drag: {
    /** Let go past this far down and it closes, px; less and it springs back */
    distance: 96,
    /** Or a flick down at least this fast, px/s */
    flick: 600,
    /** The card shrinks this much (0.08 = to 92%)... */
    shrink: 0.08,
    /** ...over the first this-many px of the pull */
    over: 240,
    /** The scrim lightens this much at `distance` */
    scrimFade: 0.35,
    back: spring(0.35, 0.2),
  },
  /** Figma's scrim (3282:30412): white 50% with a 4 px background blur, px */
  scrimBlur: 4,
  /** 'landed': the blur comes up once the card has landed (a live blur while it grows costs frames). Also 'always', 'off' */
  blur: 'landed' as 'landed' | 'always' | 'off',
  /** The blur's fade, ms */
  blurMs: 200,
  /** With reduced motion the card fades instead, ms */
  fadeMs: 200,
  carousel: {
    /** Let go: the row springs to its card carrying the finger's speed */
    settle: { type: 'spring', stiffness: 320, damping: 32, mass: 1 } as Transition,
    /** Arrow keys and a tap on a side card: a move with no bounce */
    step: spring(0.4, 0),
    /** How far a flick carries (a deceleration rate per ms: 0.998 is a scroll view's, lower stops sooner) */
    carry: 0.998,
    perSwipe: 1,
    /** Past either end the row gives a little, never more than this, px */
    edge: 80,
    /** With reduced motion: the row still follows the finger and settles this fast with no bounce, ms */
    reducedMs: 200,
  },
  /** The cards beside the one tapped: they slide in from further out once it has started to grow */
  sides: {
    /** ms */
    delay: 150,
    /** ms per card further from the one tapped */
    step: 50,
    motion: ease(0.4),
    /** px */
    slide: 16,
    /** They fade out together as the card shrinks back into its row, ms */
    outMs: 150,
  },
  /** Closing on a card whose row is out of sight (behind a closed View more benefits): it fades and shrinks in place */
  inPlace: { motion: ease(0.2), shrink: 0.96 },
};

/** The Liquid sheen behind the top of the page (src/backdrop/sheen.ts draws it) */
export const BACKDROP = {
  sheenMoving: true,
  sheen: {
    speed: 0.75,
    scaleX: 2.8,
    scaleY: 4.2,
    warp: 1.8,
    highlight: 0.7,
    shadow: 0.55,
    shadowStrength: 0.85,
    blur: 9,
    /** Fades out by this fraction of its height */
    fade: 0.55,
    base: '#FBF5E9',
    low: '#f7e8ca',
    high: '#FFFDF7',
  },
};

/**
 * The floating button (Figma 3298:5553). Its entrance is on the intro timeline (Floating button · Slide in, Expand);
 * this is everything after it. It slides away once the page scrolls past `top` and back when it returns to the top; a
 * tap scrolls to Your Membership Benefits and the button leaves for the rest of the visit.
 */
export const FLOATING_BUTTON = {
  /** The page's scroll past which it slides away, px; it comes back at or above it */
  top: 16,
  /** How many times it comes back to the top; from the next return it stays away for the visit */
  returns: 2,
  /** Leaving is quicker than arriving */
  away: spring(0.25, 0),
  back: spring(0.35, 0.2),
  /** How far down it slides away, px (72 takes it below the screen's edge) */
  awayPx: 72,
  /** The label fades in over this stretch of the Expand clip (0..1) */
  labelFrom: 0.35,
  labelTo: 1,
  /** The tap: the page scrolls to Your Membership Benefits... */
  scroll: ease(0.7, EASE_IN_OUT_SOFT),
  /** ...its title landing this far under the app bar, px */
  landing: 28,
  /** The arrow inside the button loops while it is open and on screen: down, hold, up, rest, with a turn */
  arrow: {
    /** ms after the button opens */
    startMs: 50,
    /** px at the icon's 24 px size */
    distance: 1.5,
    down: ease(0.7, EASE_IN_OUT),
    holdMs: 0,
    up: ease(0.7, EASE_IN_OUT),
    /** Pause at the top before the next loop, ms */
    restMs: 800,
    /** 'shaft': the stems revolve around the shaft as one head. Also 'twist' and 'mirror' */
    style: 'shaft' as 'shaft' | 'twist' | 'mirror',
    spin: ease(1.2, EASE_IN_OUT_SOFT),
    /** ms into the loop */
    spinAtMs: 0,
    turns: 1,
    /** The right stem turns this much later, ms */
    staggerMs: 0,
    /** Dims a stem as it turns its back to you (0 keeps the icon one colour) */
    backFade: 0.4,
    /** How thin a stem gets edge-on (0 = a line) */
    edgeOn: 0,
    /** 1: the left stem turns toward you first; -1: the right */
    direction: 1 as 1 | -1,
    /** Camera distance at 24 px, like CSS perspective: lower = deeper */
    perspective: 50,
    /** degrees */
    tilt: 0,
  },
};

/** All of the above in the shape the page reads (useTuning(), src/motion/tuning.tsx) */
export const MOTION = {
  loading: LOADING,
  skeleton: SKELETON,
  stagger: STAGGER,
  numbers: NUMBERS,
  numbersOn: NUMBERS_ON,
  appBar: APP_BAR,
  press: PRESS,
  more: MORE_BENEFITS,
  details: BENEFIT_DETAILS,
  backdrop: BACKDROP,
  fab: FLOATING_BUTTON,
};
