import { useLayoutEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { member } from '../data/landing';
import { BRAND_CLIP, BRAND_TEXT_FROM, clipStyle } from '../motion/intro';
import { useBoot } from '../motion/Boot';
import { BEAM, LOGO_STILL } from '../motion/loader';
import { appBarAnchor } from './AppBar';
import s_ from './Brand.module.css';

/**
 * The brand block at the top (Figma 3003:34009 "Brand"): the 56 px logo, then the member's name, tier and validity, one
 * after another with a blur (the intro's Brand bar and Stagger · Brand lines). The tier line is what the app bar's title
 * waits for on scroll (AppBar.tsx). The logo is the first line of the brand cascade, and every line is a bone of the
 * skeleton (Skeleton.tsx).
 */
export function Brand() {
  const tier = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    appBarAnchor.tier = tier.current;
    return () => {
      appBarAnchor.tier = null;
    };
  }, []);
  // The brand lines after the logo, which is line 0 of the cascade
  const line = (i: number) => clipStyle(BRAND_CLIP, BRAND_TEXT_FROM + i);

  return (
    <header className={s_.brand}>
      <BeamLogo />
      <div className={s_.text}>
        <motion.p className={`${s_.name} noLiga`} style={line(0)} data-bone="text">
          {member.name}
        </motion.p>
        <motion.p ref={tier} className={s_.tier} style={line(1)} data-bone="text">
          {member.tierLabel}
        </motion.p>
        <motion.p className={s_.validity} style={line(2)} data-bone="text">
          {member.validity}
        </motion.p>
      </div>
    </header>
  );
}

/**
 * The light beam logo: the first line of the brand cascade. Its loop plays over the still (the loop's
 * first frame), so nothing changes when the video starts; with reduced motion only the still shows. The tile's corners
 * are 14 at 56, as the gem's (the same Blender tile, framed the same way).
 */
function BeamLogo() {
  const { reduced } = useBoot();
  return (
    <motion.span
      role="img"
      aria-label="MMTBLACK"
      className={s_.gem}
      style={clipStyle(BRAND_CLIP, 0)}
      data-brand-gem=""
      data-bone="box"
      data-bone-radius="14"
    >
      <img src={LOGO_STILL} alt="" width={56} height={56} draggable={false} />
      {reduced ? null : (
        <video className={s_.loop} autoPlay muted loop playsInline disablePictureInPicture preload="auto" aria-hidden="true">
          {/* Safari takes the HEVC; other browsers don't play video/quicktime and fall through to the WebM */}
          <source src={BEAM.hevc} type='video/quicktime; codecs="hvc1"' />
          <source src={BEAM.webm} type="video/webm" />
        </video>
      )}
    </motion.span>
  );
}
