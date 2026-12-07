import type { CSSProperties } from 'react';
import { useBenefitDetails } from '../components/benefitDetailsStore';
import s from './GradientBackdrop.module.css';

/** The satin frame's size, content px: the picture's zoom must cover the drift on both axes */
const FRAME = { width: 360, height: 560 };

/** How far the drift may go at a zoom: the picture's edge must stay outside the frame */
export const driftLimit = (zoom: number) => Math.max(0, ((zoom - 1) * Math.min(FRAME.width, FRAME.height)) / 2);

/**
 * Each theme's picture, [1x, 2x and up], as GradientBackdrop.module.css draws them through image-set (a test checks the
 * two agree). Dark: the golden light arc from Magnific's "Abstract golden gradient light effect background" (Vineel,
 * 2026-11-29), since 2026-12-01 Vineel's smoother picture of it framed for the screen (Figma 3163:10288). Light: the
 * cream silk (option L1).
 */
export const PICTURES = {
  light: ['/assets/backdrop/light-cream-silk-2000.webp', '/assets/backdrop/light-cream-silk-3000.webp'],
  dark: ['/assets/backdrop/dark-golden-arc-smooth-720.webp', '/assets/backdrop/dark-golden-arc-smooth-1440.webp'],
} as const;

export type Drift = { on: boolean; seconds: number; px: number; zoom: number };
/** Backdrop · Picture position: where the picture sits in the frame, in % (see GradientBackdrop.module.css) */
export type Picture = { x: number; y: number; size: number };

/**
 * The picture backdrop in the satin's place (Backdrop · Light / Dark: Gradient; dark mode's default), the theme's own
 * picture. It drifts in a slow circle (Backdrop · Drift), holds still with reduced motion, and pauses while the benefit
 * details carousel is up, until the card is back in its row, as the satin does. Only this listens to the card, so opening
 * one doesn't re-render the page.
 */
export function GradientBackdrop({ drift, picture }: { drift: Drift; picture: Picture }) {
  const details = useBenefitDetails();
  const paused = !!details;
  const r = Math.min(drift.px, driftLimit(drift.zoom));
  const vars = {
    '--drift-s': `${drift.seconds}s`,
    '--drift-r': `${r}px`,
    '--drift-zoom': String(drift.zoom),
    '--pic-x': `${picture.x}%`,
    '--pic-y': `${picture.y}%`,
    '--pic-size': `${picture.size}%`,
    '--pic-k': String(picture.size / 100),
  } as CSSProperties;
  return (
    <div className={`${s.backdrop} ${drift.on ? '' : s.still} ${paused ? s.paused : ''}`} style={vars} aria-hidden="true" data-backdrop="gradient">
      <div className={s.driftX}>
        <div className={s.driftY}>
          <div className={s.image} />
        </div>
      </div>
      <div className={s.fade} />
    </div>
  );
}
