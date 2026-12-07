import { motion } from 'motion/react';
import { about } from '../data/landing';
import { SECTIONS, SECTIONS_CLIP, clipStyle } from '../motion/intro';
import { useIcon } from '../icons';
import { SectionTitle } from './SectionTitle';
import s_ from './About.module.css';

/**
 * About MMTBLACK (Figma 3003:34009): the intro, the Gold and Platinum cards in a row that
 * scrolls sideways (bleeding to the card's edges), and See how the program works. The intro's
 * fourth section: title and card enter together in one piece (the Sections bar on the
 * timeline), with the tier cards and chips already in place.
 */
export function About() {
  const icon = useIcon();
  return (
    <motion.section className={s_.section} aria-labelledby="about-title" style={clipStyle(SECTIONS_CLIP, SECTIONS.indexOf('about'))}>
      <SectionTitle id="about-title">{about.title}</SectionTitle>
      <div className={s_.tile}>
        <p className={`${s_.intro} noLiga`}>{about.intro}</p>
        <ul className={s_.cards} aria-label="MMTBLACK tiers">
          {about.tiers.map((t) => (
            <li key={t.id} className={`${s_.card} ${t.id === 'gold' ? s_.gold : s_.platinum}`}>
              <span className={s_.softness} aria-hidden="true" />
              <h3 className={`${s_.tierName} noLiga`}>{t.name}</h3>
              <div className={s_.eligibility}>
                <span className={s_.eyebrow}>{about.eligibility}</span>
                <ul className={s_.chips}>
                  {t.chips.map((c) => (
                    <li key={c} className={s_.chip}>
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ul>
        <div className={s_.ctaRow}>
          <a className={`${s_.cta} hit`} href="#how-it-works">
            {about.cta}
            <img className="chev" src={icon('/assets/icons/chev-18-gold.svg')} width={18} height={18} alt="" />
          </a>
        </div>
      </div>
    </motion.section>
  );
}
