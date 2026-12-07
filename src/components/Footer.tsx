import { motion } from 'motion/react';
import { footer } from '../data/landing';
import { SECTIONS, SECTIONS_CLIP, clipStyle } from '../motion/intro';
import s_ from './Footer.module.css';

/**
 * The footer under Compare (Figma 3326:3051, Vineel, 2026-12-07): Terms & Conditions · FAQ's, centred. Both are links
 * with no destination yet (Vineel's pick), so a tap does nothing. It enters with Compare, on the same intro step.
 */
export function Footer() {
  const [terms, faqs] = footer.links;
  return (
    <motion.footer className={s_.footer} style={clipStyle(SECTIONS_CLIP, SECTIONS.indexOf('compare'))}>
      <a className={`${s_.link} hit`} href="#" onClick={(e) => e.preventDefault()}>
        {terms}
      </a>
      <span className={s_.dot} aria-hidden="true" />
      <a className={`${s_.link} hit`} href="#" onClick={(e) => e.preventDefault()}>
        {faqs}
      </a>
    </motion.footer>
  );
}
