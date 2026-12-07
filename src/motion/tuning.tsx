import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { DialStore, useDialKit, type DialConfig, type DialPadConfig, type ResolvedValues, type SelectConfig, type TransitionConfig } from 'dialkit';
import { spring, type Transition } from 'motion/react';
import { timeScale } from './config';
import type { Handle } from './flight';
import { GEM_LOADER, LOGO, LOGOS, LOGO_LABELS, switchLogo } from './loader';
import { THEME_CHOICES, defaultChoice, setThemeChoice } from '../theme';
import { TIERS, defaultTier, setTier } from '../tier';

/**
 * The DialKit panel: everything that isn't on the intro timeline (src/motion/intro.ts).
 * Playback, the preview phone (width, height, how much the design grows), the loader's own panels
 * (the skeleton: its cascade and when the page enters; or the gem spin: Gem hand-off, Gem spin and
 * Loader look, only while it is the loader), the intro's staggers (brand lines, sections, numbers),
 * the app bar on scroll, press and hover, View more benefits, the benefit
 * details card, the Satin fold, the backdrop, the tier theme and the floating button. Transitions use DialKit's curve editor: Easing, Time
 * (spring) or Physics (spring).
 */

type Bezier = [number, number, number, number];
const OUT: Bezier = [0.23, 1, 0.32, 1];
const ease = (duration: number, curve: Bezier = OUT) => ({ type: 'easing' as const, duration, ease: curve });

const query = new URLSearchParams(location.search);
// v1 (2026-11-25): first mobile defaults. Values saved in a browser under the same ids win over
// the defaults; never change an id as part of a fix (that wipes the saved tuning).
const persist = (id: string) => ({ id: `mmtblack-mobile:${id}:v1`, persist: true as const });

/** DialKit transition → Motion transition, stretched by the slow-motion factor */
export function toMotion(t: TransitionConfig, delayMs = 0): Transition {
  const k = timeScale.get();
  const delay = (delayMs / 1000) * k;
  if (t.type === 'easing') return { type: 'tween', duration: t.duration * k, ease: t.ease, delay };
  if (t.stiffness !== undefined || t.damping !== undefined || t.mass !== undefined) {
    // Slowing time by k: stiffness / k², damping / k
    return { type: 'spring', stiffness: (t.stiffness ?? 400) / (k * k), damping: (t.damping ?? 17) / k, mass: t.mass ?? 1, delay };
  }
  return { type: 'spring', visualDuration: (t.visualDuration ?? 0.3) * k, bounce: t.bounce ?? 0, delay };
}

/** DialKit transition → a CSS transition timing ("400ms cubic-bezier(…)"), stretched by the slow-motion factor.
 *  Springs become a CSS linear() curve (Motion's spring generator), so CSS transitions can use any curve. */
export function toCss(t: TransitionConfig): string {
  const k = timeScale.get();
  if (t.type === 'easing') return `${Math.round(t.duration * 1000 * k)}ms cubic-bezier(${t.ease.join(', ')})`;
  const physics = t.stiffness !== undefined || t.damping !== undefined || t.mass !== undefined;
  const g = physics
    ? spring({ stiffness: t.stiffness ?? 400, damping: t.damping ?? 17, mass: t.mass ?? 1, keyframes: [0, 1] })
    : spring(t.visualDuration ?? 0.3, t.bounce ?? 0);
  const m = String(g).match(/^([\d.]+)ms (.+)$/);
  return m ? `${Math.round(Number(m[1]) * k)}ms ${m[2]}` : `${Math.round(400 * k)}ms cubic-bezier(${OUT.join(', ')})`;
}

// ── Gem flight path: two handles, After Effects style ─────────────────────────────────
export const PATH_PANEL_ID = persist('flight-path').id;
// The loader sits at the screen's centre and the brand gem straight above it. The default is
// Vineel's own curve (2026-11-26), a wide bow to one side (retuned the same afternoon); Reset path returns to it.
export const PATH_DEFAULT: { out: Handle; in: Handle } = { out: { along: 0.204, side: 0.205 }, in: { along: -0.14, side: 0.237 } };
const fromPad = (v: unknown, d: Handle): Handle =>
  v && typeof v === 'object' && 'x' in v && 'y' in v ? { along: Number((v as { x: number }).x), side: Number((v as { y: number }).y) } : d;

/** Write handles to the Gem hand-off panel (the on-page editor and the panel's buttons) */
export function setPathHandles(h: Partial<{ out: Handle; in: Handle }>) {
  const r = (v: number) => Math.round(v * 1000) / 1000;
  const updates: Record<string, { x: number; y: number }> = {};
  if (h.out) updates['Out'] = { x: r(h.out.along), y: r(h.out.side) };
  if (h.in) updates['In'] = { x: r(h.in.along), y: r(h.in.side) };
  DialStore.updateValues(PATH_PANEL_ID, updates);
}

const HANDLE_RANGE = { side: [-2, 2] as const };
const pad = (h: Handle, along: readonly [number, number]) => ({
  type: 'pad' as const,
  x: [h.along, along[0], along[1], 0.001] as [number, number, number, number],
  y: [h.side, HANDLE_RANGE.side[0], HANDLE_RANGE.side[1], 0.001] as [number, number, number, number],
  labels: { x: 'X', y: 'Y' },
});

/**
 * The default values of a panel that isn't showing: the loader not playing has no panel (its dials would do nothing),
 * but the page's tuning keeps the same shape for both
 */
function defaultsOf<T extends DialConfig>(config: T): ResolvedValues<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(config)) {
    if (k === '_collapsed') continue;
    if (Array.isArray(v)) out[k] = v[0];
    else if (v && typeof v === 'object' && 'type' in v && v.type === 'select') {
      const sel = v as SelectConfig;
      const first = sel.options[0];
      out[k] = sel.default ?? (typeof first === 'string' ? first : first?.value);
    } else if (v && typeof v === 'object' && 'type' in v && v.type === 'pad') {
      const pad = v as DialPadConfig;
      out[k] = { x: pad.x?.[0] ?? 0, y: pad.y?.[0] ?? 0 };
    } else if (v && typeof v === 'object' && !('type' in v)) out[k] = defaultsOf(v as DialConfig);
    else out[k] = v;
  }
  return out as ResolvedValues<T>;
}

// ?load=slow simulates a 3 s load; ?load=<ms> simulates a load of that length
const loadParam = query.get('load');
const loadMs = loadParam === 'slow' ? 3000 : Number(loadParam) >= 0 && loadParam !== null && loadParam !== '' ? Math.min(8000, Number(loadParam)) : null;

/** Phone widths the preview offers: Android 360 to 412, iPhone 375 to 440 */
export const DEVICE_WIDTHS = [360, 375, 390, 393, 402, 412, 430, 440] as const;
const widthParam = Number(query.get('w'));
// ?bars=show or ?bars=hide sets the Phone bars default (screenshot checks against Figma use show)
const barsParam = query.get('bars');
// ?backdrop=satin or ?backdrop=gradient sets the Backdrop · Light and Dark defaults (both); ?backdrop=sheen is light only
const backdropParam = query.get('backdrop');

// The skeleton while the page loads (Vineel, 2026-12-06, after his Skeleton Screen Loop render). One pass is the
// Skeleton · Loop clip on the timeline; these set the bones inside it. Defaults: Vineel's tuning (pasted 2026-12-06).
const SKELETON_DIALS = {
  // How much later each bone starts than the one before, in reading order (squeezed if the pass is too short)
  'Stagger ms': [50, 0, 150, 5],
  // Each bone's fade in, eased out
  'Fade in ms': [600, 50, 1000, 10],
  // Between passes every bone fades out together, before the cascade starts again
  'Fade out between ms': [300, 0, 800, 10],
  // On: the cascade repeats while the page loads, as the render does. Off: one cascade, then it holds
  'Loop while loading': true,
  // The cards behind their bones: the card surface's colour at this strength (0 = bones only)
  'Card panel %': [60, 0, 100, 1],
  // Each part as it comes in: every bone fades out exactly as its own content fades in (the brand's with their
  // line, a card's with its section), so the screen is never empty. All at once: the whole skeleton fades out
  // together with the Skeleton · Fade out clip, then the page comes in
  'Hand-off': {
    type: 'select',
    options: [
      { value: 'section', label: 'Each part as it comes in' },
      { value: 'together', label: 'All at once' },
    ],
    default: 'section',
  },
  // Keeps the Brand, Sections, Numbers and floating button clips pinned to the skeleton's Fade out as it moves
  'Page enters': {
    type: 'select',
    options: [
      { value: 'fading', label: 'As it fades out' },
      { value: 'gone', label: 'Once it has gone' },
      { value: 'manual', label: 'Manual' },
    ],
    default: 'gone',
  },
  'Then wait ms': [0, 0, 1000, 10],
} satisfies DialConfig;

// The gem spin's panels (main until 2026-12-06), Vineel's tuning
const GEM_HAND_OFF_DIALS = {
  'Edit path on page': false,
  // Out leaves the loader gem, In arrives at the brand gem. X = along the straight line
  // (right = toward the brand gem), Y = off it, both as a share of the distance, so the
  // curve holds on any phone
  'Out': pad(PATH_DEFAULT.out, [-1, 2]),
  'In': pad(PATH_DEFAULT.in, [-2, 1]),
  'Flip side': { type: 'action' },
  'Reset path': { type: 'action' },
  'Bank along arc': [0, 0, 1, 0.05],
  // Keeps the Brand and Sections clips pinned to the flight as it changes
  'Page enters': {
    type: 'select',
    options: [
      { value: 'settled', label: 'Gem settles' },
      { value: 'arrived', label: 'Gem arrives' },
      { value: 'manual', label: 'Manual' },
    ],
    default: 'settled',
  },
  'Then wait ms': [0, 0, 1000, 10],
} satisfies DialConfig;

function useGemHandOff() {
  return useDialKit('Gem hand-off', GEM_HAND_OFF_DIALS, {
    ...persist('flight-path'),
    defaultCollapsed: true,
    onAction: (action) => {
      const v = DialStore.getValues(PATH_PANEL_ID);
      const out = fromPad(v['Out'], PATH_DEFAULT.out);
      const inn = fromPad(v['In'], PATH_DEFAULT.in);
      // Mirror the curve to the other side of the line
      if (action === 'Flip side') setPathHandles({ out: { ...out, side: -out.side }, in: { ...inn, side: -inn.side } });
      // Back to the default curve
      if (action === 'Reset path') setPathHandles(PATH_DEFAULT);
    },
  });
}

const GEM_SPIN_DIALS = {
  // Whole turns, so it always lands facing front. 0 = it flies at rest
  'Turns while flying': [1, 0, 3, 1],
  // Same as loader: each turn exactly like a loop of the loader (its speed and easing,
  // the Loader · Gem turn clip's length), from take-off, so it finishes just after the
  // gem lands. Fit the flight: squeezed into the flight, ending as the gem settles
  'Turn speed': {
    type: 'select',
    options: [
      { value: 'loader', label: 'Same as loader' },
      { value: 'flight', label: 'Fit the flight' },
    ],
    default: 'loader',
  },
  // Fit the flight: from rest as it takes off, so it leaves the loader smoothly
  'Spin-up ms': [250, 0, 1000, 10],
  // Fit the flight: ends as the gem settles at the top (Gem flight clip)
  'Slow-down ms': [300, 0, 1000, 10],
  // Stays still: facing front once its turns are done. Slow loop: it goes on into a
  // gentle loop (Seconds per turn) and keeps turning at the top
  'After it settles': {
    type: 'select',
    options: [
      { value: 'still', label: 'Stays still' },
      { value: 'loop', label: 'Slow loop' },
    ],
    default: 'still',
  },
  'Seconds per turn': [10, 3, 60, 0.5],
  // Blends each frame of the render into the next, so a slow turn glides instead of stepping
  'Smooth between frames': true,
} satisfies DialConfig;

const LOADER_LOOK_DIALS = {
  'Gem size': [74, 48, 160, 2],
} satisfies DialConfig;

function useAllDials(onAction: (path: string) => void) {
  const playback = useDialKit(
    'Playback',
    {
      'Replay intro': { type: 'action' },
      'Replay entry': { type: 'action' },
      // Which logo is the mark (Vineel, 2026-12-07), and with it the loader: the light beam with the skeleton, the Gold
      // or Platinum gem with the gem spin. Switching reloads the page into it; also ?logo=beam, gold or platinum on any
      // link (loader.ts)
      Logo: {
        type: 'select',
        options: LOGOS.map((value) => ({ value, label: LOGO_LABELS[value] })),
        default: LOGO,
      },
      'Slow motion': [Math.max(1, Number(query.get('slow')) || 1), 1, 6, 0.5],
      // As on timeline: the intro plays the script above (one pass of the skeleton, or one turn of the gem, then the
      // page). Simulate load: the loader behaves as it would on a real load of this length.
      // Real load: the loader follows the page's own loading (fonts and first-screen images)
      // with the dials below; it also lasts at least Load time unless that is switched off.
      Loading: {
        type: 'select',
        options: [
          { value: 'scripted', label: 'As on timeline' },
          { value: 'real', label: 'Simulate load' },
          { value: 'page', label: 'Real load' },
        ],
        default: import.meta.env.VITE_LOADING === 'page' && loadMs === null ? 'page' : 'real',
      },
      'Simulated load': {
        _collapsed: loadMs === null,
        // How long loading takes. The skeleton: 4900 (set for a 4.6 s Loop on 2026-12-06; with Vineel's 2.5 s Loop, 300
        // before the skeleton shows, a full pass, and the second pass's cascade, then its hold finishes at Finish speed).
        // The gem spin: 4150 = 300 before the loader shows + 250 before the gem starts turning + two 1.8 s turns, so the
        // gem turns twice and then flies (Vineel, 2026-11-26)
        'Load time ms': [loadMs ?? (GEM_LOADER ? 4150 : 4900), 0, 8000, 50],
        // Real load waits for this too, so every visit sees the loader's passes or turns
        // (Vineel chose it for the live site, 2026-11-26); off = only as long as loading takes
        'Real load at least Load time': true,
        // Loads quicker than this never show the loader: the page enters straight away (with the gem in place)
        'Show loader after ms': [300, 0, 1000, 10],
        // Once shown, the loader stays at least this long, so it never flashes
        'Minimum on screen ms': [900, 0, 3000, 50],
        // The skeleton hands over only at the end of a pass, every bone showing, and the gem flies off only at the end of
        // a turn; once loaded, the loader finishes its pass or turn this much faster
        'Finish speed': [2, 1, 4, 0.25],
      },
    },
    { onAction, defaultCollapsed: true },
  );

  // The phone the page is previewed in on a computer (a real phone always shows it full
  // screen). Grow with width: how much the 360 design grows on wider phones (Vineel,
  // 2026-11-25: grow fully, 360 = Figma, 440 = 122%, capped at 440). 0 = never grow: Figma's
  // type and spacing with a wider layout.
  const preview = useDialKit(
    'Preview',
    {
      'Phone width': {
        type: 'select',
        options: DEVICE_WIDTHS.map((w) => ({ value: String(w), label: `${w} px` })),
        default: String(DEVICE_WIDTHS.includes(widthParam as (typeof DEVICE_WIDTHS)[number]) ? widthParam : 360),
      },
      'Phone height': [800, 560, 1000, 1],
      'Grow with width': [1, 0, 1, 0.05],
      // Auto: the Figma status and navigation bars on the preview phone, none on a real phone
      // (it has its own; the page then leaves room for them with the safe-area insets)
      'Phone bars': {
        type: 'select',
        options: [
          { value: 'auto', label: 'Auto' },
          { value: 'show', label: 'Show' },
          { value: 'hide', label: 'Hide' },
        ],
        default: barsParam === 'show' || barsParam === 'hide' ? barsParam : 'auto',
      },
      // Scales the preview phone down to fit a short window (the page inside is unchanged)
      'Fit to window': true,
      // Auto follows the phone's (or the computer's) light or dark setting, as the live site does; Light and Dark
      // force one (also ?theme=light / ?theme=dark). Dark mode: "Onyx & champagne" (Vineel, 2026-11-29), theme.ts
      Theme: {
        type: 'select',
        options: [
          { value: 'auto', label: 'Auto (follows the phone)' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ],
        default: defaultChoice(),
      },
    },
    { ...persist('preview'), defaultCollapsed: true },
  );

  // The skeleton's panel, only while it is the loader (the light beam, the default; Playback · Logo)
  const skeleton = GEM_LOADER ? defaultsOf(SKELETON_DIALS) : useDialKit('Skeleton', SKELETON_DIALS, { ...persist('skeleton'), defaultCollapsed: true });

  // The gem spin's panels, only while it is the loader (a gem in Playback · Logo). The hand-off from the loader to the brand
  // gem at the top of the page: the shape of the path the gem flies along and when the page enters. The flight's
  // timing is the Gem flight clip on the timeline (Travel = how far along this path, Size = loader → brand gem).
  const path = GEM_LOADER ? useGemHandOff() : defaultsOf(GEM_HAND_OFF_DIALS);
  // The gem's own turn after the loader: one more loop as it flies, at the loader's speed, ending facing front at the
  // top, then it stays still (Vineel, 2026-11-26). The loader's turns are the Gem turn clip on the timeline.
  const spin = GEM_LOADER ? useDialKit('Gem spin', GEM_SPIN_DIALS, { ...persist('gem-spin'), defaultCollapsed: true }) : defaultsOf(GEM_SPIN_DIALS);
  // Sizes are Figma px at 360; they grow with the page on wider phones
  const look = GEM_LOADER ? useDialKit('Loader look', LOADER_LOOK_DIALS, { ...persist('loader-look'), defaultCollapsed: true }) : defaultsOf(LOADER_LOOK_DIALS);

  // The intro's staggers: how much later each item starts than the one before. The timeline
  // bars (Brand · Name, tier, validity, Sections · Spend → Compare, Numbers · Headline, spends,
  // bookings) set when the first one starts, how long each takes and how it moves (curve)
  const stagger = useDialKit(
    'Stagger',
    {
      // The gem, the member's name, the tier, then the validity (Vineel's tuned trial: 90, Sections 200)
      'Brand lines ms': [90, 0, 300, 5],
      // Spend details, Earnings and Savings, Your Membership Benefits, About MMTBLACK, then
      // Compare Tier Benefits (all five in the cascade, Vineel 2026-11-27)
      'Sections ms': [200, 0, 400, 5],
      // Completed Spends, then Completed Bookings (each number with its bar)
      'Numbers ms': [60, 0, 400, 5],
    },
    { ...persist('stagger'), defaultCollapsed: true },
  );

  // How Completed Spends and Completed Bookings arrive: each number rolls up while its bar fills.
  // Their timing is the Numbers bar on the timeline (Spends, bookings), the gap between them
  // Stagger · Numbers ms. The headline amount doesn't roll (Vineel, 2026-11-30)
  const numbers = useDialKit(
    'Numbers',
    {
      // On (Vineel, 2026-11-30): the numbers roll and the bars fill. Off: both are simply there
      // with their card, nothing moving (the 2026-11-27 trial's setting)
      'Roll up': true,
      Style: {
        type: 'select',
        options: [
          { value: 'roll', label: 'Roll digits' },
          { value: 'count', label: 'Count up' },
        ],
        default: 'roll',
      },
    },
    { ...persist('numbers'), defaultCollapsed: true },
  );

  // The status bar and top app bar on scroll (Figma 3003:34451): transparent over the satin at
  // the top, filling white as the page scrolls under them. The gem and MMTBLACK PLATINUM appear
  // in the middle of the bar once the brand's tier line has passed under it. Distances are the
  // page's scroll in Figma px.
  const appBar = useDialKit(
    'App bar',
    {
      'Fill from px': [8, 0, 200, 1],
      'Fill to px': [56, 0, 300, 1],
      // Follows scroll: the title fades in with the scroll and back out on the way up.
      // Plays at point: once the point is passed it plays on its own, with Title motion.
      'Title shows': {
        type: 'select',
        options: [
          { value: 'scroll', label: 'Follows scroll' },
          { value: 'point', label: 'Plays at point' },
        ],
        default: 'scroll',
      },
      // 0 = as the bottom of MMTBLACK PLATINUM under the name passes the bar's bottom edge
      'Title point px': [0, -120, 200, 1],
      'Title distance px': [24, 4, 120, 1],
      'Title motion': ease(0.3),
      'Title rise px': [8, 0, 24, 1],
      'Title blur px': [2, 0, 4, 0.5],
    },
    { ...persist('app-bar'), defaultCollapsed: true },
  );

  // Touch first: cards and the benefits list's rows scale a touch while pressed, links dim. Hover (a mouse
  // in the preview) nudges the chevrons and tints the earnings cards, as on desktop.
  const press = useDialKit(
    'Press and hover',
    {
      'Press scale': [0.97, 0.9, 1, 0.005],
      'Press ms': [160, 0, 600, 10],
      'Row press opacity': [0.6, 0.2, 1, 0.05],
      'Earnings card press': '#fff3de',
      // The same in dark mode: a warmer step up from the dark tile
      'Earnings card press (dark)': '#2e2820',
      'Arrow nudge px': [3, 0, 10, 0.5],
      'Nudge ms': [160, 0, 600, 10],
      'Colour ms': [150, 0, 600, 10],
    },
    { ...persist('press'), defaultCollapsed: true },
  );

  // View more benefits (Figma 3054:503 → 3064:7094, 2026-11-29): the list grows to show its other three rows and
  // shrinks back. Its height follows one spring (the sections below glide down with it); the rows fade and rise in one
  // after another as it grows and fade out together as it closes; the chevron turns with the list.
  const moreList = useDialKit(
    'View more benefits',
    {
      Open: { type: 'spring' as const, visualDuration: 0.4, bounce: 0 },
      Close: { type: 'spring' as const, visualDuration: 0.3, bounce: 0 },
      'Rows in': {
        _collapsed: true,
        Motion: ease(0.35),
        // After the list starts to grow
        'Delay ms': [60, 0, 400, 10],
        'Stagger ms': [40, 0, 200, 5],
        Rise: [8, 0, 32, 1],
        Blur: [0, 0, 8, 0.5],
      },
      // Closing: the rows fade out together this fast, as the list shrinks over them
      'Rows out ms': [120, 0, 400, 10],
      'Reduced motion fade ms': [200, 0, 600, 10],
    },
    { ...persist('more-benefits'), defaultCollapsed: true },
  );

  // Benefit details card (Figma 3054:2159, 2026-11-28). A tap on a benefit row grows the row into its details card
  // (container transform) over the blurred scrim; closing shrinks it back into the row. One progress drives the box, the
  // cross-fade and the scrim (src/motion/containerTransform.ts), so a close mid-way turns it straight round.
  const details = useDialKit(
    'Benefit details',
    {
      // Vineel's tuning (2026-11-28): a quick open with a little bounce, and a quicker close with the same bounce
      Open: { type: 'spring' as const, visualDuration: 0.3, bounce: 0.2 },
      Close: { type: 'spring' as const, visualDuration: 0.25, bounce: 0.2 },
      'Cross-fade': {
        _collapsed: true,
        // The row's icon, title and chevron are gone by this point of the way
        'Row out by': [0.3, 0.05, 1, 0.01],
        // The card's picture, text and button fade in over this stretch, as the surface grows around them. They start
        // just after the row has gone (Vineel's tuning, 2026-11-28), so the two never read as one muddy layer.
        'Card in from': [0.32, 0, 1, 0.01],
        'Card in by': [0.5, 0.05, 1, 0.01],
        // The picture starts this much larger and settles as the card opens (1 = no zoom)
        'Picture zoom': [1.06, 1, 1.3, 0.01],
      },
      // Pull the card down to close it, as on a phone sheet
      'Drag to close': {
        _collapsed: true,
        // Let go past this far down and it closes; less and it springs back
        'Close after px': [96, 20, 300, 1],
        // Or a quick flick down, at least this fast
        'Flick px/s': [600, 100, 3000, 10],
        // The card shrinks this much (0.08 = to 92%) over the first Shrink over px of the pull
        Shrink: [0.08, 0, 0.3, 0.01],
        'Shrink over px': [240, 40, 600, 10],
        // How much the scrim lightens at Close after px
        'Scrim fade': [0.35, 0, 1, 0.01],
        'Spring back': { type: 'spring' as const, visualDuration: 0.35, bounce: 0.2 },
      },
      // Figma's scrim (3282:30412): white 50% with a background blur of 4 px (black 50% in dark mode). The page's one
      // full-screen blur: the backdrop pauses under it.
      'Scrim blur px': [4, 0, 16, 0.5],
      // When the blur shows (2026-11-29). A live blur over the whole screen is redrawn on every frame anything moves
      // above it (measured 2026-12-04: about 6 times the compositor's work per frame while the row is swiped). After it
      // lands: the card grows over the plain scrim and the blur comes up once it has landed, staying while the carousel
      // is up (Vineel, 2026-12-04: the blur on, the default); Throughout blurs the grow too; Off leaves the scrim plain
      // (Vineel's tuning from 2026-11-29 until then)
      'Scrim blur': {
        type: 'select',
        options: [
          { value: 'landed', label: 'After it lands' },
          { value: 'always', label: 'Throughout' },
          { value: 'off', label: 'Off' },
        ],
        default: 'landed',
      },
      'Blur fade ms': [200, 0, 600, 10],
      'Reduced motion fade ms': [200, 0, 600, 10],
      // The carousel (Figma 3282:33359, 2026-12-04): every card in one row, in the list's order, swiped sideways. The card
      // in focus is tall and the others short; they trade height as the row moves, keeping their centre line.
      Carousel: {
        _collapsed: true,
        // Let go, the row springs to its card carrying the finger's speed (a physics spring, so the speed carries over)
        'Swipe settle': { type: 'spring' as const, stiffness: 320, damping: 32, mass: 1 },
        // The arrow keys and a tap on a side card: a move on screen, with no bounce (no throw)
        Step: { type: 'spring' as const, visualDuration: 0.4, bounce: 0 },
        // How far a flick carries (Apple's deceleration rate a ms: 0.998 is a scroll view's, lower stops sooner)
        'Flick carry': [0.998, 0.99, 0.999, 0.0005],
        'Cards per swipe': [1, 1, 5, 1],
        // Past either end the row gives a little, never more than this
        'Edge give px': [80, 0, 200, 1],
        // With reduced motion the row still follows the finger; let go, it settles this fast with no bounce
        'Reduced motion settle ms': [200, 0, 600, 10],
      },
      // The cards beside the one tapped: they slide in from further out once it has started to grow, one step per card
      // further from it, and fade out together as it shrinks back into its row
      'Side cards': {
        _collapsed: true,
        'Delay ms': [150, 0, 600, 10],
        'Stagger ms': [50, 0, 200, 5],
        Motion: ease(0.4),
        'Slide px': [16, 0, 48, 1],
        'Out ms': [150, 0, 400, 10],
      },
      // Closing on a card whose row is out of sight (behind a closed View more benefits): it fades and shrinks a little
      // where it is
      'Close in place': {
        _collapsed: true,
        Motion: ease(0.2),
        Shrink: [0.96, 0.8, 1, 0.01],
      },
    },
    { ...persist('benefit-details'), defaultCollapsed: true },
  );

  // Defaults: the speed Vineel tuned on desktop (3), and the Figma still's own wave
  // (Amplitude 40, Frequency 0.0105, Breathing 30), so frame one is the Figma frame
  const satin = useDialKit(
    'Satin fold',
    {
      Moving: true,
      Speed: [3, 0, 3, 0.05],
      Amplitude: [40, 0, 120, 1],
      Frequency: [0.0105, 0.002, 0.03, 0.0005],
      Breathing: [30, 0, 80, 1],
      // Where the band sits: Position moves it down the frame (phone units from the top, the Figma still's 150), Tilt
      // turns it (how far its right end rises per unit across; 0 is level, the still's 0.34)
      Position: [150, 0, 400, 1],
      Tilt: [0.34, -1, 1, 0.01],
    },
    { ...persist('satin'), defaultCollapsed: true },
  );

  // What sits behind the top of the page, per theme (Vineel, 2026-11-29): the Liquid sheen in light mode (final, the
  // evening of 2026-11-29; the Satin fold before it), and in dark mode Magnific's "Abstract golden gradient light effect
  // background", the golden light arc (option 2 of the look-alikes; it replaced the warm amber glow, option C, the same day).
  // Liquid sheen: the backdrop studio's, light only (its colours are the cream ones below; Vineel's tuning, 2026-11-27).
  // Gradient: the theme's picture, drifting in a slow circle at constant speed (light: the cream silk, option L1).
  // Satin fold: the WebGL fold (its own panel above; Black silk in dark mode).
  const backdrop = useDialKit(
    'Backdrop',
    {
      Light: {
        type: 'select',
        options: [
          { value: 'sheen', label: 'Liquid sheen' },
          { value: 'satin', label: 'Satin fold' },
          { value: 'gradient', label: 'Cream silk' },
        ],
        default: backdropParam === 'gradient' || backdropParam === 'satin' ? backdropParam : 'sheen',
      },
      Dark: {
        type: 'select',
        options: [
          { value: 'gradient', label: 'Golden arc' },
          { value: 'satin', label: 'Satin fold' },
        ],
        default: backdropParam === 'satin' ? 'satin' : 'gradient',
      },
      // Light · Liquid sheen (the same controls as the backdrop studio's and the 2026-11-27 trial's, Vineel's tuning)
      'Liquid sheen': {
        _collapsed: true,
        Moving: true,
        Speed: [0.75, 0, 1.5, 0.01],
        'Pattern width': [2.8, 0.5, 8, 0.1],
        'Pattern height': [4.2, 0.5, 10, 0.1],
        Warp: [1.8, 0, 4, 0.05],
        'Highlight threshold': [0.7, 0.3, 0.98, 0.01],
        'Shadow threshold': [0.55, 0.02, 0.7, 0.01],
        'Shadow strength': [0.85, 0, 1.5, 0.01],
        Softness: [9, 0, 20, 0.5],
        'Fade out at %': [55, 20, 100, 1],
        Ground: { type: 'color', default: '#FBF5E9' },
        'Shadow tint': { type: 'color', default: '#f7e8ca' },
        Highlight: { type: 'color', default: '#FFFDF7' },
      },
      // Where the picture sits in the frame. The whole picture is there (not just its middle), as tall as the frame at
      // Size 100%: Horizontal pans across it (0 = its left edge, 50 = centred, 100 = its right edge), Vertical pans
      // down it once Size has made it taller than the frame (0 = its top). Defaults (Vineel's tuning, 2026-11-29): its
      // right edge, top, 100%, still (Drift off, no drift px, no zoom).
      'Picture position': {
        'Horizontal %': [100, 0, 100, 1],
        'Vertical %': [0, 0, 100, 1],
        'Size %': [100, 100, 250, 5],
      },
      Drift: false,
      'Seconds per circle': [30, 8, 120, 1],
      'Drift px': [0, 0, 20, 1],
      'Drift zoom': [1, 1, 1.2, 0.01],
    },
    { ...persist('backdrop'), defaultCollapsed: true },
  );

  // Tier themes (2026-11-30, for review; tier.ts): Trip.com's tier pages as the reference. A tier theme puts a soft wash
  // of the tier's colour where the backdrop is (in both light and dark), fading into the page, and recolours the tier
  // line, links, icons, rails and chips (global.css). Live look: the page as it ships (the default; also ?tier=).
  // Platinum's mark is the white v11 gem (Vineel, 2026-11-30). Wash: how much of the tier's colour, and where its eased
  // fade into the page starts and ends (% of the 560 frame). Glow: the soft light behind the gem, centred on it at 360
  // with the preview's bars (content px, so it grows with the page). Platinum · grainy (Vineel, 2026-11-30) puts licensed
  // Magnific pictures there instead (Spotlight in light, the Metallic light band in dark): Grainy · light / dark place
  // each (as Backdrop · Picture position), dim it with the page colour and fade it into the page. Dark is framed at 125%
  // (the band sits lower, behind the progress card) and dimmed 40%, so the name, tier and validity over it stay readable
  // (Vineel's ask): the validity, the faintest, measures 5.9:1 at the bright end of the grain, 5.1:1 under an iPhone's
  // taller status bar.
  const tierTheme = useDialKit(
    'Tier theme',
    {
      Tier: {
        type: 'select',
        options: [
          { value: 'live', label: 'Live look' },
          { value: 'gold', label: 'Gold' },
          { value: 'platinum-grey', label: 'Platinum · grey' },
          { value: 'platinum-grainy', label: 'Platinum · grainy' },
        ],
        default: defaultTier(),
      },
      Wash: {
        'Strength %': [100, 0, 100, 1],
        'Fade from %': [30, 0, 100, 1],
        'Fade to %': [90, 10, 100, 1],
      },
      Glow: {
        _collapsed: true,
        'Strength %': [100, 0, 100, 1],
        'X %': [50, 0, 100, 1],
        'Y px': [88, 0, 400, 1],
        'Width px': [240, 40, 600, 2],
        'Height px': [180, 40, 500, 2],
      },
      'Grainy · light': {
        _collapsed: true,
        'Horizontal %': [50, 0, 100, 1],
        'Vertical %': [0, 0, 100, 1],
        'Size %': [110, 100, 250, 5],
        'Dim %': [0, 0, 90, 1],
        'Fade from %': [40, 0, 100, 1],
        'Fade to %': [95, 10, 100, 1],
      },
      'Grainy · dark': {
        _collapsed: true,
        'Horizontal %': [25, 0, 100, 1],
        'Vertical %': [0, 0, 100, 1],
        'Size %': [125, 100, 250, 5],
        'Dim %': [40, 0, 90, 1],
        'Fade from %': [40, 0, 100, 1],
        'Fade to %': [95, 10, 100, 1],
      },
    },
    { ...persist('tier-theme'), defaultCollapsed: true },
  );

  // The floating button (Figma 3298:5553, Vineel, 2026-12-05). Its entrance is two bars on the Intro timeline (Floating
  // button · Slide in, Expand); this is everything after it. It slides away once the page scrolls past Top px and back
  // when it returns to the top; a tap scrolls to Your Membership Benefits and the button leaves for the rest of the visit.
  // The arrow is Vineel's Arrow Down micro-interaction (branch claude/project-thread-cylotv). Defaults: Vineel's tuning
  // in the landing (pasted 2026-12-05: Back with a 0.2 bounce, the arrow bobbing 1.5 px and starting 50 ms after the
  // button opens; the rest as he tuned the icon on 2026-12-02).
  const fab = useDialKit(
    'Floating button',
    {
      // The page's scroll (content px) past which it slides away; it comes back at or above it
      'Top px': [16, 0, 200, 1],
      // How many times it comes back to the top after the page has scrolled away; from the next return it stays away for
      // the rest of the visit (Vineel, 2026-12-05: not back after more than 2)
      'Comes back times': [2, 0, 10, 1],
      // Away (scrolling down, or tapped) and back (at the top again): springs, so a quick scroll up and down turns them
      // round from wherever they are. Leaving is quicker than arriving (Emil Kowalski's rules).
      Away: { type: 'spring' as const, visualDuration: 0.25, bounce: 0 },
      Back: { type: 'spring' as const, visualDuration: 0.35, bounce: 0.2 },
      // How far down it slides away (72 takes it fully below the screen's edge)
      'Away px': [72, 0, 120, 1],
      // The label fades in over this stretch of the Expand bar, once the pill has opened enough to hold it
      'Label in from': [0.35, 0, 1, 0.01],
      'Label in by': [1, 0, 1, 0.01],
      // The tap: the page scrolls to Your Membership Benefits, its title landing this far under the app bar (Compare's
      // pinned title sits 28 under it)
      'Scroll to benefits': ease(0.7, [0.645, 0.045, 0.355, 1]),
      'Lands under app bar px': [28, 0, 120, 1],
      Arrow: {
        _collapsed: true,
        // Loops while the button is open and on screen, starting this long after it opens
        'Starts after open ms': [50, 0, 6000, 50],
        // How far the arrow travels down, in px at its 24 px size
        'Distance px': [1.5, 0, 8, 0.25],
        Down: ease(0.7, [0.77, 0, 0.175, 1]),
        'Hold ms': [0, 0, 1000, 10],
        Up: ease(0.7, [0.77, 0, 0.175, 1]),
        // Pause at the top before the next loop
        'Rest ms': [800, 0, 3000, 10],
        // Around the shaft: the stems revolve around the shaft as one head (Vineel's pick). Ribbon twist: each stem turns
        // on its own length. Mirror flap: they revolve in opposite directions.
        Style: {
          type: 'select' as const,
          options: [
            { value: 'shaft', label: 'Around the shaft' },
            { value: 'twist', label: 'Ribbon twist' },
            { value: 'mirror', label: 'Mirror flap' },
          ],
          default: 'shaft',
        },
        // One turn, starting with the Down move (Emil's softer in-out, so the stems read edge-on)
        Spin: ease(1.2, [0.645, 0.045, 0.355, 1]),
        'Spin starts at ms': [0, 0, 1500, 10],
        Turns: [1, 0.5, 4, 0.5],
        'Right stem delay ms': [0, 0, 600, 10],
        // Dims a stem as it turns its back to you (0 keeps the icon one colour)
        'Back fade': [0.4, 0, 0.8, 0.05],
        'Edge-on width': [0, 0, 1, 0.05],
        Direction: {
          type: 'select' as const,
          options: [
            { value: 'forward', label: 'Left stem toward you' },
            { value: 'reverse', label: 'Right stem toward you' },
          ],
          default: 'forward',
        },
        // Camera distance in px at 24 px, like CSS perspective: lower = deeper
        'Perspective px': [50, 12, 240, 1],
        'Camera tilt °': [0, 0, 60, 1],
      },
    },
    { ...persist('floating-button'), defaultCollapsed: true },
  );

  return { playback, preview, skeleton, path, spin, look, numbers, stagger, appBar, press, moreList, details, satin, backdrop, tierTheme, fab };
}

const pick = <T extends string>(v: unknown, options: readonly T[], d: T): T => (options.includes(v as T) ? (v as T) : d);

/** Tier theme · Grainy · light / dark → the picture's framing, dim and fade (TierBackdrop) */
const grainy = (g: Record<'Horizontal %' | 'Vertical %' | 'Size %' | 'Dim %' | 'Fade from %' | 'Fade to %', number>) => ({
  x: g['Horizontal %'],
  y: g['Vertical %'],
  size: g['Size %'],
  dim: g['Dim %'],
  from: g['Fade from %'],
  to: g['Fade to %'],
});

function normalise(d: ReturnType<typeof useAllDials>) {
  const { playback: p, preview: pv, skeleton: sk, path: fp, spin: gs, look: l, numbers: nb, stagger: sg, appBar: ab, press: pr, moreList: ml, details: bd, satin: st, backdrop: bk, tierTheme: tt, fab: fb } = d;
  return {
    logo: pick(p.Logo, LOGOS, LOGO),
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
      theme: pick(pv.Theme, THEME_CHOICES, 'auto'),
    },
    skeleton: {
      stagger: sk['Stagger ms'] / 1000,
      fadeIn: sk['Fade in ms'] / 1000,
      ease: OUT,
      between: sk['Fade out between ms'] / 1000,
      loop: sk['Loop while loading'],
      panel: sk['Card panel %'],
      handoff: pick(sk['Hand-off'], ['section', 'together'] as const, 'section'),
      entry: pick(sk['Page enters'], ['fading', 'gone', 'manual'] as const, 'fading'),
      wait: sk['Then wait ms'],
    },
    path: {
      out: fromPad(fp['Out'], PATH_DEFAULT.out),
      in: fromPad(fp['In'], PATH_DEFAULT.in),
      bank: fp['Bank along arc'],
      edit: fp['Edit path on page'],
      entry: pick(fp['Page enters'], ['settled', 'arrived', 'manual'] as const, 'settled'),
      wait: fp['Then wait ms'],
    },
    spin: {
      turns: gs['Turns while flying'],
      pace: pick(gs['Turn speed'], ['loader', 'flight'] as const, 'loader'),
      spinUp: gs['Spin-up ms'] / 1000,
      slowDown: gs['Slow-down ms'] / 1000,
      idle: pick(gs['After it settles'], ['still', 'loop'] as const, 'still') === 'loop' ? 1 / Math.max(0.1, gs['Seconds per turn']) : 0,
    },
    smoothFrames: gs['Smooth between frames'],
    stagger: {
      brand: sg['Brand lines ms'],
      sections: sg['Sections ms'],
      numbers: sg['Numbers ms'],
    },
    numbers: pick(nb.Style, ['roll', 'count'] as const, 'roll'),
    numbersOn: nb['Roll up'],
    look: { gemSize: l['Gem size'] },
    appBar: {
      fillFrom: ab['Fill from px'],
      fillTo: ab['Fill to px'],
      title: pick(ab['Title shows'], ['scroll', 'point'] as const, 'scroll'),
      point: ab['Title point px'],
      distance: ab['Title distance px'],
      motion: ab['Title motion'],
      rise: ab['Title rise px'],
      blur: ab['Title blur px'],
    },
    press: {
      scale: pr['Press scale'],
      ms: pr['Press ms'],
      rowOpacity: pr['Row press opacity'],
      earnPress: pr['Earnings card press'],
      earnPressDark: pr['Earnings card press (dark)'],
      nudge: pr['Arrow nudge px'],
      nudgeMs: pr['Nudge ms'],
      colourMs: pr['Colour ms'],
    },
    more: {
      open: ml.Open,
      close: ml.Close,
      rows: {
        motion: ml['Rows in'].Motion,
        delay: ml['Rows in']['Delay ms'],
        step: ml['Rows in']['Stagger ms'],
        rise: ml['Rows in'].Rise,
        blur: ml['Rows in'].Blur,
      },
      outMs: ml['Rows out ms'],
      fadeMs: ml['Reduced motion fade ms'],
    },
    details: {
      open: bd.Open,
      close: bd.Close,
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
        back: bd['Drag to close']['Spring back'],
      },
      scrimBlur: bd['Scrim blur px'],
      blur: bd['Scrim blur'] as 'landed' | 'always' | 'off',
      blurMs: bd['Blur fade ms'],
      fadeMs: bd['Reduced motion fade ms'],
      carousel: {
        settle: bd.Carousel['Swipe settle'],
        step: bd.Carousel.Step,
        carry: bd.Carousel['Flick carry'],
        perSwipe: bd.Carousel['Cards per swipe'],
        edge: bd.Carousel['Edge give px'],
        reducedMs: bd.Carousel['Reduced motion settle ms'],
      },
      sides: {
        delay: bd['Side cards']['Delay ms'],
        step: bd['Side cards']['Stagger ms'],
        motion: bd['Side cards'].Motion,
        slide: bd['Side cards']['Slide px'],
        outMs: bd['Side cards']['Out ms'],
      },
      inPlace: { motion: bd['Close in place'].Motion, shrink: bd['Close in place'].Shrink },
    },
    satin: { moving: st.Moving, speed: st.Speed, amplitude: st.Amplitude, frequency: st.Frequency, breathing: st.Breathing, position: st.Position, tilt: st.Tilt },
    backdrop: {
      light: pick(bk.Light, ['sheen', 'satin', 'gradient'] as const, 'sheen'),
      dark: pick(bk.Dark, ['gradient', 'satin'] as const, 'gradient'),
      picture: { x: bk['Picture position']['Horizontal %'], y: bk['Picture position']['Vertical %'], size: bk['Picture position']['Size %'] },
      drift: { on: bk.Drift, seconds: bk['Seconds per circle'], px: bk['Drift px'], zoom: bk['Drift zoom'] },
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
      away: fb.Away,
      back: fb.Back,
      awayPx: fb['Away px'],
      labelFrom: fb['Label in from'],
      labelTo: fb['Label in by'],
      scroll: fb['Scroll to benefits'],
      landing: fb['Lands under app bar px'],
      arrow: {
        startMs: fb.Arrow['Starts after open ms'],
        distance: fb.Arrow['Distance px'],
        down: fb.Arrow.Down,
        holdMs: fb.Arrow['Hold ms'],
        up: fb.Arrow.Up,
        restMs: fb.Arrow['Rest ms'],
        style: pick(fb.Arrow.Style, ['shaft', 'twist', 'mirror'] as const, 'shaft'),
        spin: fb.Arrow.Spin,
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
    tierTheme: {
      tier: pick(tt.Tier, TIERS, 'live'),
      wash: {
        strength: tt.Wash['Strength %'],
        from: tt.Wash['Fade from %'],
        to: tt.Wash['Fade to %'],
        glow: { strength: tt.Glow['Strength %'], x: tt.Glow['X %'], y: tt.Glow['Y px'], width: tt.Glow['Width px'], height: tt.Glow['Height px'] },
      },
      picture: {
        light: grainy(tt['Grainy · light']),
        dark: grainy(tt['Grainy · dark']),
      },
    },
  };
}

export type Tuning = ReturnType<typeof normalise>;
type Ctx = { t: Tuning; actions: React.MutableRefObject<((path: string) => void) | null> };
const TuningCtx = createContext<Ctx | null>(null);

export function TuningProvider({ children }: { children: ReactNode }) {
  const actions = useRef<((path: string) => void) | null>(null);
  const dials = useAllDials((path) => actions.current?.(path));
  const t = normalise(dials);
  timeScale.set(t.slow); // read by s() and toMotion() at render time

  // Press and hover live in CSS
  const { press } = t;
  useEffect(() => {
    const r = document.documentElement.style;
    r.setProperty('--press-scale', String(press.scale));
    r.setProperty('--press-ms', `${press.ms}ms`);
    r.setProperty('--press-opacity', String(press.rowOpacity));
    r.setProperty('--earn-press', press.earnPress);
    r.setProperty('--earn-press-dark', press.earnPressDark);
    r.setProperty('--nudge', `${press.nudge}px`);
    r.setProperty('--nudge-ms', `${press.nudgeMs}ms`);
    r.setProperty('--colour-ms', `${press.colourMs}ms`);
  }, [press.scale, press.ms, press.rowOpacity, press.earnPress, press.earnPressDark, press.nudge, press.nudgeMs, press.colourMs]);

  // Light or dark (Preview · Theme), and the tier theme (Tier theme · Tier)
  useEffect(() => setThemeChoice(t.preview.theme), [t.preview.theme]);
  useEffect(() => setTier(t.tierTheme.tier), [t.tierTheme.tier]);
  // Playback · Logo: each logo's loader is its own timeline, so the page reloads into it
  useEffect(() => switchLogo(t.logo), [t.logo]);

  const value = useMemo(() => ({ t, actions }), [JSON.stringify(t)]); // eslint-disable-line react-hooks/exhaustive-deps
  return <TuningCtx.Provider value={value}>{children}</TuningCtx.Provider>;
}

export const useTuning = () => {
  const c = useContext(TuningCtx);
  if (!c) throw new Error('useTuning outside TuningProvider');
  return c.t;
};
export const useTuningActions = () => {
  const c = useContext(TuningCtx);
  if (!c) throw new Error('useTuningActions outside TuningProvider');
  return c.actions;
};
