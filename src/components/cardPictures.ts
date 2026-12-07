import type { BenefitDetails } from '../data/landing';

/** How wide a card's picture shows: 304 at 360, growing with the page to 372 at 440 (layout.ts); 304 in the preview
 *  phone on a computer. The card (BenefitDetails.tsx) and the decoding ahead use the same string, so the browser picks
 *  the same copy for both. */
export const pictureSizes = (w: number) => `(min-width: 600px) ${w}px, (min-width: 440px) ${Math.round((w * 440) / 360)}px, calc(${w} / 360 * 100vw)`;
export const PICTURE_SIZES = pictureSizes(304);

/** Decoded pictures, held so the browser keeps them ready */
const decoded = new Map<string, HTMLImageElement>();

/**
 * Fetch and decode a card's picture ahead of the tap (Benefits.tsx: the visible rows' once the list is on screen, the
 * other three as the list opens). The card shows the picture on its first frame, so a picture still to decode would
 * hold that frame up.
 */
export function predecode(d: BenefitDetails | undefined) {
  if (!d || decoded.has(d.image.src) || typeof Image === 'undefined') return;
  const img = new Image();
  img.sizes = pictureSizes(d.image.width);
  img.srcset = d.image.srcSet;
  img.src = d.image.src;
  decoded.set(d.image.src, img);
  img.decode().catch(() => undefined);
}
