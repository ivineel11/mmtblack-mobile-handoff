import { BEAM, GEM_FILES, type GemColour } from './gemLoop';

/**
 * Which logo is the mark, and with it which loading animation plays before the page comes in (Vineel, 2026-12-07):
 *
 * - Light beam (the default): Vineel's gold beam logo (Blender, 2026-10-30), the gold light tracing the star's edge,
 *   15 s a lap, with the skeleton loader (2026-12-06).
 * - Gold gem (the v11 cream gem) or Platinum gem (the v11 white gem), with the gem spin, the loader that was live until
 *   2026-12-06 (the gem turning in the middle of the screen, then flying up to the brand along its arc).
 *
 * One build carries all three, so any can be shown at any time:
 *
 * - `?logo=beam`, `?logo=gold` or `?logo=platinum` on any link, the live site included; the older `?loader=gem` still
 *   opens the gem spin (with the Platinum gem under a Platinum tier theme, as it was), `?loader=skeleton` the beam
 * - Playback · Logo in DialKit (localhost and previews), remembered in this browser
 *
 * The skeleton and the gem spin are different intro timelines with their own clips and panels (intro.ts, tuning.tsx),
 * so the choice is read once as the page starts, and switching it reloads the page.
 */
export const LOGOS = ['beam', 'gold', 'platinum'] as const;
export type Logo = (typeof LOGOS)[number];

export const LOGO_LABELS: Record<Logo, string> = { beam: 'Light beam', gold: 'Gold gem', platinum: 'Platinum gem' };

export type LoaderKind = 'skeleton' | 'gem';

const KEY = 'mmtblack-mobile:logo';
const isLogo = (v: unknown): v is Logo => LOGOS.includes(v as Logo);

/** The light beam brings the skeleton; either gem the gem spin */
export function loaderFor(logo: Logo): LoaderKind {
  switch (logo) {
    case 'beam':
      return 'skeleton';
    case 'gold':
    case 'platinum':
      return 'gem';
    default: {
      const never: never = logo;
      return never;
    }
  }
}

/** ?logo= wins; then the older ?loader=; then the choice saved from Playback · Logo (only where the dials show); else the light beam */
export function pickLogo(search: string, saved: string | null): Logo {
  const q = new URLSearchParams(search);
  const logo = q.get('logo');
  if (isLogo(logo)) return logo;
  const loader = q.get('loader');
  if (loader === 'skeleton') return 'beam';
  if (loader === 'gem') return q.get('tier')?.startsWith('platinum') ? 'platinum' : 'gold';
  return isLogo(saved) ? saved : 'beam';
}

function savedChoice() {
  if (import.meta.env.VITE_DIALS === '0') return null;
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export const LOGO: Logo = typeof location === 'undefined' ? 'beam' : pickLogo(location.search, savedChoice());
export const LOADER: LoaderKind = loaderFor(LOGO);
/** The gem spin is showing */
export const GEM_LOADER = LOADER === 'gem';
/** The gem drawn with the gem spin: the cream gem for Gold, the white one for Platinum */
export const GEM_COLOUR: GemColour = LOGO === 'platinum' ? 'white' : 'cream';
/** The gem's still and turn sprite (the gem spin) */
export const GEM = GEM_FILES[GEM_COLOUR];
/** The logo at rest: the brand's still under the beam's loop, and the app bar's 24 px logo */
export const LOGO_STILL = GEM_LOADER ? GEM.tile : BEAM.still;

/** Playback · Logo: remember the choice and reload into it (dropping a ?logo= or ?loader= that would override it) */
export function switchLogo(next: Logo) {
  if (next === LOGO) return;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Private mode: the reload below still carries the choice in the address
  }
  const url = new URL(location.href);
  url.searchParams.delete('loader');
  url.searchParams.set('logo', next);
  if (savedChoice() === next) url.searchParams.delete('logo');
  location.replace(url);
}

/**
 * One frame of the loader held past its clip while the page loads (Boot.tsx): `phase` counts the skeleton's passes (or
 * the gem's turns) since the hold began, `step` is this frame's share of one. The loader hands over only as a pass
 * ends, so a load that finishes part way through the third pass or later plays that pass out (at Finish speed)
 * instead of snapping its remaining bones in (or the gem back to rest) the moment loading is done.
 */
export function holdStep(phase: number, step: number, ready: boolean) {
  const next = phase + step;
  return { phase: next, release: ready && Math.floor(next) > Math.floor(phase) };
}
