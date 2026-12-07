// Satin fold, mobile. The same maths as the phone backdrop the desktop band was made from
// (mmtblack-landing/src/satin.js, a 390 × 560 viewBox), fitted to Figma's 360 frame exactly as
// the still "Backdrop · Satin fold" in 3003:34009 is: x × 360/390, y × 1, lifted 86 units
// (Glow at y -196, Satin band at y 40.3, Edge highlight 114 above it). At t = 20 the shader
// reproduces that still.

export type SatinParams = {
  speed: number;
  position: number;
  tilt: number;
  amplitude: number;
  frequency: number;
  thickness: number;
  breathing: number;
  /** Figma layer blur 27 → Gaussian sigma 13.5 px */
  softness: number;
  backOpacity: number;
  bandOpacity: number;
  edgeOpacity: number;
  glowOpacity: number;
  /** Fade mask: solid to this fraction of the band height, then fades out */
  fade: number;
  base: string;
  glow: string;
  back: string;
  band1: string;
  band2: string;
  band3: string;
  band4: string;
  band5: string;
  /** The thin highlight above the band: white in light, champagne in dark */
  edge: string;
};

export const SATIN_DEFAULTS: SatinParams = {
  speed: 1,
  position: 150,
  tilt: 0.34,
  amplitude: 40,
  frequency: 0.0105,
  thickness: 92,
  breathing: 30,
  softness: 13.5,
  backOpacity: 0.3,
  bandOpacity: 0.4,
  edgeOpacity: 0.85,
  glowOpacity: 0.9,
  fade: 0.55,
  base: '#FBF5E9',
  glow: '#FFFDF7',
  back: '#EBD2A0',
  band1: '#FFFDF7',
  band2: '#EFD198',
  band3: '#DCB266',
  band4: '#F2DDB2',
  band5: '#FBF5E9',
  edge: '#FFFFFF',
};

/**
 * Dark mode, "Black silk" (Vineel, 2026-11-29): the same fold and motion, recoloured. The sheet is the dark page,
 * the glow a faint warm lift, the band dark silk catching a champagne sheen across its middle, and the edge
 * highlight a dim champagne line instead of white.
 */
export const SATIN_DARK: SatinParams = {
  ...SATIN_DEFAULTS,
  backOpacity: 0.28,
  bandOpacity: 0.42,
  edgeOpacity: 0.32,
  glowOpacity: 0.9,
  base: '#0E0D0B',
  glow: '#221E19',
  back: '#4E4232',
  band1: '#2B2621',
  band2: '#6F6048',
  band3: '#C2A26B',
  band4: '#3E352A',
  band5: '#1A1814',
  edge: '#EAD5A8',
};

/** The clock value the Figma still was taken at. Motion starts here so frame 1 = the design. */
export const SATIN_T0 = 20;

/** Figma's satin frame: 360 wide (the phone's 390 units squeezed to it), 560 tall */
export const SATIN_FRAME = { width: 360, height: 560 } as const;
/** The phone units the satin's maths is written in */
export const SATIN_UNITS = 390;
