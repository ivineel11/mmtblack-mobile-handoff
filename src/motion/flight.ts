import { motionValue } from 'motion/react';

/**
 * Where the gem is during the hand-off. The intro driver fills these from the Gem flight
 * clip: Travel = how far along the path (0 = the loader's centre, 1 = the brand gem at the
 * top of the page; the spring takes it a little past 1 and back), Size = 0 loader size → 1
 * the brand gem's size. The path's shape is the Gem hand-off panel's two handles (the Out and
 * In pads), which can also be dragged on the page (Edit path on page, PathEditor.tsx).
 */
export const anchors = {
  /** The loader layer (the phone screen, unzoomed): the flight is drawn in its coordinates */
  layer: null as HTMLElement | null,
  /** The 56 px brand gem at the top of the page, where the flight lands */
  target: null as HTMLElement | null,
};

/**
 * Travel (0 → 1, a little past with the spring) at every 1/30 s of the Gem flight clip,
 * from take-off to rest. Boot fills it from the timeline; the path editor draws a dot at
 * each, like After Effects' motion path, so the spacing shows the speed.
 */
export const flightFrames: { travel: number[] } = { travel: [] };

/** 0 = in the loader, 1 = flying, 2 = landed in the brand */
export const gemStage = motionValue(0);
/** Top-left corner, size and banking of the flying gem, in the loader layer's pixels */
export const gemX = motionValue(0);
export const gemY = motionValue(0);
export const gemSize = motionValue(96);
export const gemRotate = motionValue(0);

/**
 * One handle of the path, After Effects style, measured against the straight line from the
 * loader to the brand gem (so the same curve holds at any phone width): `along` = how
 * far toward the brand gem, `side` = how far off the line (positive = the Rise first side), both
 * as a share of the distance. The out handle starts at the loader gem, the in handle at the
 * brand gem.
 */
export type Handle = { along: number; side: number };

export type FlightPath = {
  out: Handle;
  in: Handle;
  /** 0 = stays upright, 1 = tilts fully with the curve */
  bank: number;
};

/**
 * The old Arc height / Arc peak / Arc side dials as handles. They drew Motion arc()'s
 * quadratic curve (one control point `peak` of the way along, `height` × the distance off
 * the line); a cubic with each handle 2/3 of the way to that point is the very same curve,
 * timed the same, so the default path flies exactly as before.
 */
export function arcHandles(height: number, peak: number, side: 'over' | 'under'): { out: Handle; in: Handle } {
  const signed = side === 'over' ? height : -height;
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return { out: { along: r((2 / 3) * peak), side: r((2 / 3) * signed) }, in: { along: r((2 / 3) * (peak - 1)), side: r((2 / 3) * signed) } };
}

type P = { x: number; y: number };
const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

/** A handle (line-relative) → a point in the layer */
function handlePoint(anchor: P, from: P, to: P, h: Handle): P {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // along = the line's direction, side = its normal (-dy, dx); both scaled by the distance
  return { x: anchor.x + h.along * dx - h.side * dy, y: anchor.y + h.along * dy + h.side * dx };
}

/** A layer point → the handle it makes from this anchor (inverse of handlePoint) */
export function pointHandle(anchor: P, from: P, to: P, p: P): Handle {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const d2 = dx * dx + dy * dy || 1;
  const vx = p.x - anchor.x;
  const vy = p.y - anchor.y;
  return { along: (vx * dx + vy * dy) / d2, side: (-vx * dy + vy * dx) / d2 };
}

/**
 * A cubic Bézier from `from` to `to`, shaped by two line-relative handles (Out leaves `from`,
 * In arrives at `to`). t = 0 is `from` and 1 is `to`; past 1 (a spring's overshoot) it carries
 * on along the curve's own direction. The gem's flight and the benefit cards' arc both use it.
 */
export function bezier(from: P, to: P, out: Handle, inn: Handle) {
  const h1 = handlePoint(from, from, to, out);
  const h2 = handlePoint(to, from, to, inn);
  const point = (t: number): P => {
    const u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t;
    return { x: a * from.x + b * h1.x + c * h2.x + e * to.x, y: a * from.y + b * h1.y + c * h2.y + e * to.y };
  };
  return { h1, h2, point };
}

/**
 * The flight path: a cubic Bézier from the loader gem's centre to the brand gem's centre,
 * shaped by its two handles. Travel (the Gem flight clip) is t along it; the spring takes
 * t a little past 1 and back, which carries on along the curve's own direction.
 */
export function flightCurve(from: P, to: P, path: FlightPath) {
  const { h1, h2, point } = bezier(from, to, path.out, path.in);
  const angle = (t: number) => {
    const u = 1 - t;
    let x = 3 * u * u * (h1.x - from.x) + 6 * u * t * (h2.x - h1.x) + 3 * t * t * (to.x - h2.x);
    let y = 3 * u * u * (h1.y - from.y) + 6 * u * t * (h2.y - h1.y) + 3 * t * t * (to.y - h2.y);
    if (Math.hypot(x, y) < 1e-6) {
      // A handle pulled all the way in: take the direction from the points either side
      const a = point(t - 1e-3);
      const b = point(t + 1e-3);
      x = b.x - a.x;
      y = b.y - a.y;
    }
    return (Math.atan2(y, x) * 180) / Math.PI;
  };
  const a0 = angle(0);
  const turn = wrap(angle(1) - a0);
  // Tilt relative to a steady turn from start to end, so the gem is upright at both ends
  const rotate = (t: number) => (path.bank ? wrap(angle(t) - (a0 + turn * t)) * path.bank : 0);
  return { from, to, h1, h2, point, rotate };
}

/**
 * Where the flight starts and ends, in the loader layer's px: the layer's centre and the
 * brand gem's centre. k is the preview's fit-to-window scale, 1 on a phone. The brand gem
 * is inside the zoomed page, so its size here already includes the zoom.
 *
 * Chromium before 128 (still inside some editors' built-in browsers) reports a box inside a
 * CSS-zoomed element divided by the zoom, from the window's corner, while the loader layer
 * isn't zoomed. The page spans the screen, as the layer does, so its measured width against
 * the layer's gives that factor back (1 where zoom is standard).
 */
export function flightEnds() {
  const L = anchors.layer;
  const T = anchors.target;
  if (!L || !T) return null;
  const lr = L.getBoundingClientRect();
  const k = L.offsetWidth ? lr.width / L.offsetWidth : 1;
  const pageWidth = T.closest('[data-page]')?.getBoundingClientRect().width;
  const z = pageWidth ? lr.width / pageWidth : 1;
  const b = T.getBoundingClientRect();
  const tr = { left: b.left * z, top: b.top * z, width: b.width * z, height: b.height * z };
  const from = { x: L.offsetWidth / 2, y: L.offsetHeight / 2 };
  const to = { x: (tr.left + tr.width / 2 - lr.left) / k, y: (tr.top + tr.height / 2 - lr.top) / k };
  return { from, to, k, tileSize: tr.width / k };
}

export function placeGem(travel: number, size: number, loaderSize: number, path: FlightPath) {
  const ends = flightEnds();
  if (!ends) return;
  const s = loaderSize + (ends.tileSize - loaderSize) * size;
  const curve = flightCurve(ends.from, ends.to, path);
  const p = curve.point(travel);
  gemSize.set(s);
  gemX.set(p.x - s / 2);
  gemY.set(p.y - s / 2);
  gemRotate.set(curve.rotate(travel));
}
