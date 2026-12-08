import { motion } from 'motion/react';
import { earnings, inr } from '../data/landing';
import { SECTIONS, SECTIONS_CLIP, clipStyle } from '../motion/intro';
import { SectionTitle } from './SectionTitle';
import s_ from './Earnings.module.css';

/**
 * Earnings and Savings (Figma 3003:34009): the total, then myCash earned and Savings side by
 * side. The intro's second section: title and card enter together in one piece (the Sections
 * bar on the timeline), with the total and the split cards already in place. Figma 3280:24047 (2026-12-08): the total and its period on one line.
 */
export function Earnings() {
  return (
    <motion.section className={s_.section} aria-labelledby="earnings-title" style={clipStyle(SECTIONS_CLIP, SECTIONS.indexOf('earnings'))} data-entry="earnings">
      <SectionTitle id="earnings-title">{earnings.title}</SectionTitle>
      <div className={s_.card} data-bone="card">
        <p className={s_.total} data-bone="text">
          <b>{inr(earnings.total)}</b>
          {/* Figma 3280:24053: the space is its own run, Heavy 22, and sets the 26 px line */}{' '}
          <span className={s_.totalLabel}>{earnings.totalLabel}</span>
        </p>
        <div className={s_.split}>
          {earnings.items.map((item) => (
            <div key={item.id} className={s_.cell}>
              <a className={s_.earnCard} href={`#${item.id}`} data-bone="box">
                <span className={s_.earnMain}>
                  <span className={s_.icon}>
                    <img src={item.icon} width={24} height={24} alt="" />
                  </span>
                  <span className={s_.earnText}>
                    <span className={s_.earnAmount}>{inr(item.amount)}</span>
                    <span className={s_.earnLabel}>{item.label}</span>
                  </span>
                </span>
                <img className="chev" src="/assets/icons/chev-20.svg" width={20} height={20} alt="" />
              </a>
            </div>
          ))}
        </div>
      </div>
    </motion.section>
  );
}
