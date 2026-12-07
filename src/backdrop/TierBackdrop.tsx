import { useMemo, type CSSProperties } from 'react';
import { pictureVeil, washBackground, type PictureParams, type WashParams } from './tierWash';
import { TIER_PICTURES, type TierTheme } from '../tier';
import type { Theme } from '../theme';
import s from './TierBackdrop.module.css';

/**
 * A tier theme's backdrop (tier.ts) in the satin's place, the top 560 of the page, scrolling with it: the tier wash, or
 * for Platinum grainy the theme's picture (TIER_PICTURES), dimmed and fading into the page. It holds still, so it needs
 * nothing from the benefit card or reduced motion; it fades in with the intro (the Backdrop clip on the layer around it),
 * as the other backdrops do.
 */
export function TierBackdrop({ tier, theme, wash, picture }: { tier: TierTheme; theme: Theme; wash: WashParams; picture: Record<Theme, PictureParams> }) {
  const framing = picture[theme];
  const hasPicture = !!TIER_PICTURES[tier];
  const background = useMemo(() => (hasPicture ? pictureVeil(framing).join(', ') : washBackground(wash)), [hasPicture, framing, wash]);
  if (!hasPicture) return <div className={s.wash} style={{ background }} aria-hidden="true" data-backdrop="tier" />;
  const vars = { '--pic-x': `${framing.x}%`, '--pic-y': `${framing.y}%`, '--pic-size': `${framing.size}%` } as CSSProperties;
  return (
    <div className={s.wash} style={vars} aria-hidden="true" data-backdrop="tier" data-picture="">
      <div className={s.picture} />
      <div className={s.wash} style={{ background }} data-veil="" />
    </div>
  );
}
