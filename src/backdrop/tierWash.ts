/**
 * The tier wash (tier themes, 2026-11-30): the tier's colour at the top of the page, fading into the page colour, with a
 * soft light behind the gem, as Trip.com's tier pages have it. Drawn with CSS gradients from the theme's tokens
 * (global.css --wash-top, --wash-glow, --page), so it meets the page exactly in light and dark and costs nothing per frame.
 *
 * Both fades are eased (Emil Kowalski: extra colour stops along an ease curve): a straight fade shows an edge where it
 * starts and where it meets the flat page; smoothstep starts and ends flat, so neither shows. The colours mix in oklab,
 * which keeps a tint from greying on its way to the page.
 */

/** Tier theme · Wash and Glow (the dials), in % of the 560 px frame and content px */
export type WashParams = {
  /** How much of the tier's colour, 0 to 100 % (0 = the page colour) */
  strength: number;
  /** Where the fade starts and where it reaches the page colour, % of the frame */
  from: number;
  to: number;
  glow: { strength: number; x: number; y: number; width: number; height: number };
};

/** The backdrop frame's height (App.module.css .satin), content px */
export const WASH_FRAME = 560;
/** Colour stops along each fade */
export const WASH_STOPS = 10;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round = (n: number) => Math.round(n * 100) / 100;
const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** `token` mixed into `other` by pct %; at the ends the plain colours, so the wash's last stop is exactly the page */
const mix = (token: string, pct: number, other: string) =>
  pct >= 100 ? `var(${token})` : pct <= 0 ? other : `color-mix(in oklab, var(${token}) ${round(pct)}%, ${other})`;

/** The glow's box, kept inside the wash: it must have faded out before the wash meets the page */
export function glowBox(p: WashParams) {
  const bottom = (clamp(p.to, 1, 100) / 100) * WASH_FRAME;
  const y = clamp(p.glow.y, 0, bottom);
  return { x: clamp(p.glow.x, 0, 100), y, width: Math.max(1, p.glow.width), height: Math.max(1, Math.min(p.glow.height, bottom - y)) };
}

/** The wash's background layers, top first: the glow (if any), then the tier's colour fading into the page */
export function washLayers(p: WashParams): string[] {
  const strength = clamp(p.strength, 0, 100);
  const to = clamp(p.to, 1, 100);
  const from = clamp(p.from, 0, to);
  const stops = [`${mix('--wash-top', strength, 'var(--page)')} 0%`];
  for (let i = 0; i <= WASH_STOPS; i++) {
    const t = i / WASH_STOPS;
    stops.push(`${mix('--wash-top', strength * (1 - smoothstep(t)), 'var(--page)')} ${round(from + (to - from) * t)}%`);
  }
  const layers = [`linear-gradient(to bottom, ${stops.join(', ')})`];

  const glow = clamp(p.glow.strength, 0, 100);
  if (glow > 0) {
    const g = glowBox(p);
    const ring = Array.from({ length: WASH_STOPS + 1 }, (_, i) => {
      const t = i / WASH_STOPS;
      return `${mix('--wash-glow', glow * (1 - smoothstep(t)), 'transparent')} ${round(t * 100)}%`;
    });
    layers.unshift(`radial-gradient(${round(g.width)}px ${round(g.height)}px at ${round(g.x)}% ${round(g.y)}px, ${ring.join(', ')})`);
  }
  return layers;
}

export const washBackground = (p: WashParams) => washLayers(p).join(', ');

/** Tier theme · Grainy · light / dark (the dials): where the picture sits (as Backdrop · Picture position), how much
 *  of the page colour dims it (so the text over it stays readable), and its fade into the page, in % */
export type PictureParams = { x: number; y: number; size: number; dim: number; from: number; to: number };

/**
 * The layers over a tier picture, top first: the eased fade into the page colour (clear to `from`, exactly the page by
 * `to`), then the dim, a veil of the page colour over the whole picture
 */
export function pictureVeil(p: PictureParams): string[] {
  const to = clamp(p.to, 1, 100);
  const from = clamp(p.from, 0, to);
  const stops = ['transparent 0%'];
  for (let i = 0; i <= WASH_STOPS; i++) {
    const t = i / WASH_STOPS;
    stops.push(`${mix('--page', 100 * smoothstep(t), 'transparent')} ${round(from + (to - from) * t)}%`);
  }
  const layers = [`linear-gradient(to bottom, ${stops.join(', ')})`];
  const dim = clamp(p.dim, 0, 100);
  if (dim > 0) {
    const veil = mix('--page', dim, 'transparent');
    layers.push(`linear-gradient(${veil}, ${veil})`);
  }
  return layers;
}
