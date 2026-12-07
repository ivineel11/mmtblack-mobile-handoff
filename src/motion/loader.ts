/**
 * The logo and the loader.
 *
 * The mark at the top of the page is Vineel's light beam logo (Blender gold beam loop, 2026-10-30: the gold light
 * tracing the star's edge, 15 s a lap, 450 frames at 30 fps), 224 px, framed for the 56 px brand tile
 * (scripts/make-beam-logo.py). The still is the loop's first frame: the brand before the loop plays and with reduced
 * motion, and the app bar's 24 px logo. The loop is HEVC with alpha for Safari (it doesn't draw WebM's alpha) and VP9
 * with alpha for the rest. While the page loads, the skeleton plays (Skeleton.tsx, skeleton.ts).
 */
export const BEAM = {
  still: '/assets/logo/logo-beam@4x.webp',
  hevc: '/assets/logo/logo-beam.mov',
  webm: '/assets/logo/logo-beam.webm',
};

/** The logo at rest: the brand's still under the beam's loop, and the app bar's 24 px logo */
export const LOGO_STILL = BEAM.still;

/**
 * One frame of the skeleton held past its clip while the page loads (Boot.tsx): `phase` counts the skeleton's passes
 * since the hold began, `step` is this frame's share of one. The skeleton hands over only as a pass ends, so a load
 * that finishes part way through the third pass or later plays that pass out (at Finish speed) instead of snapping its
 * remaining bones in the moment loading is done.
 */
export function holdStep(phase: number, step: number, ready: boolean) {
  const next = phase + step;
  return { phase: next, release: ready && Math.floor(next) > Math.floor(phase) };
}
