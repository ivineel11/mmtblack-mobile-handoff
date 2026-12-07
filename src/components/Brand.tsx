import { useLayoutEffect, useRef } from 'react';
import { motion, useTransform } from 'motion/react';
import { darkMember, member } from '../data/landing';
import { useTheme } from '../theme';
import { BRAND_CLIP, BRAND_TEXT_FROM, clipStyle } from '../motion/intro';
import { useBoot } from '../motion/Boot';
import { anchors, gemStage } from '../motion/flight';
import { BEAM } from '../motion/gemLoop';
import { GEM_LOADER, LOGO_STILL } from '../motion/loader';
import { gemAngle } from '../motion/spin';
import { useTuning } from '../motion/tuning';
import { appBarAnchor } from './AppBar';
import { GemSprite } from './GemSprite';
import s_ from './Brand.module.css';

/**
 * The brand block at the top (Figma 3003:34009 "Brand"): the 56 px gem, then the member's name, tier and validity, one
 * after another with a blur (the intro's Brand bar and Stagger · Brand lines). The tier line is what the app bar's title
 * waits for on scroll (AppBar.tsx). How the gem comes in depends on the loader (loader.ts):
 *
 * - The skeleton (the default, 2026-12-06): the gem is the first line of the brand cascade, and every line is a bone of
 *   the skeleton (Skeleton.tsx).
 * - The gem spin: the loader's gem flies up and lands here (it shows once the flight has come to rest, finishing its
 *   turn: Gem spin; facing front it is the crisp still), and the name, tier and validity come in as it lands.
 */
export function Brand() {
  const dark = useTheme() === 'dark';
  const tier = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    appBarAnchor.tier = tier.current;
    return () => {
      appBarAnchor.tier = null;
    };
  }, [dark]);
  // The brand lines after the gem: with the skeleton the gem is line 0 of the cascade
  const line = (i: number) => clipStyle(BRAND_CLIP, BRAND_TEXT_FROM + i);

  return (
    <header className={s_.brand}>
      {GEM_LOADER ? <LandingGem /> : <BeamLogo />}
      {dark ? (
        // Figma 3163:10288: no name; the tier line and validity are the first two lines of the cascade
        <div className={s_.text}>
          <motion.p ref={tier} className={s_.tier} style={line(0)} data-bone="text">
            {darkMember.tierLabel}
          </motion.p>
          <motion.p className={s_.validity} style={line(1)} data-bone="text">
            {darkMember.validity}
          </motion.p>
        </div>
      ) : (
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
      )}
    </header>
  );
}

/**
 * The light beam logo, with the skeleton: the first line of the brand cascade. Its loop plays over the still (the loop's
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

/** The gem spin's gem: where the loader's gem lands (flight.ts), shown once it has come to rest */
function LandingGem() {
  const { smoothFrames } = useTuning();
  const gem = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    anchors.target = gem.current;
    return () => {
      anchors.target = null;
    };
  }, []);
  const landed = useTransform(gemStage, (s): number => (s === 2 ? 1 : 0));
  return (
    <GemSprite
      ref={gem}
      angle={gemAngle}
      smooth={smoothFrames}
      still
      when={landed}
      label="MMTBLACK"
      className={s_.gem}
      style={{ opacity: landed }}
      data-brand-gem=""
    />
  );
}
