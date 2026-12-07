// The v11 cream gem (Blender, 30 fps), as the mobile Figma frame frames it: the Gold gem. The v11 white gem is the
// Platinum gem (Vineel, 2026-11-30), the same render in white, framed the same way. Playback · Logo picks (loader.ts).
export type GemColour = 'cream' | 'white';

/**
 * The gem at rest, 224 px (56 css px at 4x): the brand gem, the app bar's 24 px gem, the
 * loader's still and the flying gem. Figma crops the render to 287..793 of its 1080 px
 * (scripts/make-mobile-assets.py, which cuts the white one the same way).
 */
export const GEM_TILE = '/assets/icons/gem-mobile@4x.webp';
export const GEM_TILE_WHITE = '/assets/icons/gem-mobile-white@4x.webp';

// Its 360° clockwise turn, 192 px cells: frames 20-90 of the 108-frame loop, rest pose at
// both ends, packed into one WebP sprite so the timeline can scrub the turn frame by frame,
// in every browser (Safari included). It is the desktop's sprite, framed for the desktop
// brand tile (277..803 of the render), so the loader draws the mobile framing out of each
// cell: 10 px of the render in from each side (3.65 of 192) and 506 render px across. The
// white sprite is the desktop's white gem trial's (branch claude/white-gem), laid out the same.
export const GEM_TURN = {
  sprite: '/gem/gem-v11-cream-turn-sprite.webp',
  frames: 71,
  cols: 9,
  size: 192,
  /** The mobile framing inside each cell, cell px */
  crop: { inset: (10 / 526) * 192, size: (506 / 526) * 192 },
};
export const GEM_TURN_WHITE_SPRITE = '/gem/gem-v11-white-turn-sprite.webp';

/** The still and the turn sprite for a gem colour */
export const GEM_FILES: Record<GemColour, { tile: string; sprite: string }> = {
  cream: { tile: GEM_TILE, sprite: GEM_TURN.sprite },
  white: { tile: GEM_TILE_WHITE, sprite: GEM_TURN_WHITE_SPRITE },
};

/**
 * The light beam logo (Vineel's Blender gold beam loop, 2026-10-30: the gold light tracing the star's edge, 15 s a lap,
 * 450 frames at 30 fps), 224 px, framed as the gem is (scripts/make-beam-logo.py). The still is the loop's first frame:
 * the brand before the loop plays and with reduced motion, and the app bar's 24 px logo. The loop is HEVC with alpha
 * for Safari (it doesn't draw WebM's alpha) and VP9 with alpha for the rest.
 */
export const BEAM = {
  still: '/assets/logo/logo-beam@4x.webp',
  hevc: '/assets/logo/logo-beam.mov',
  webm: '/assets/logo/logo-beam.webm',
};
