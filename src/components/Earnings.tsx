import { motion } from 'motion/react';
import { earnings, inr } from '../data/landing';
import { SECTIONS, SECTIONS_CLIP, clipStyle } from '../motion/intro';
import { useIcon } from '../icons';
import { SectionTitle } from './SectionTitle';
import s_ from './Earnings.module.css';

/**
 * Earnings and Savings (Figma 3003:34009): the total, then myCash earned and Savings side by
 * side. The intro's second section: title and card enter together in one piece (the Sections
 * bar on the timeline), with the total and the split cards already in place.
 */
export function Earnings() {
  const icon = useIcon();
  return (
    <motion.section className={s_.section} aria-labelledby="earnings-title" style={clipStyle(SECTIONS_CLIP, SECTIONS.indexOf('earnings'))} data-entry="earnings">
      <SectionTitle id="earnings-title">{earnings.title}</SectionTitle>
      <div className={s_.card} data-bone="card">
        <div className={s_.earned}>
          <p className={s_.period} data-bone="text">{earnings.period}</p>
          <p className={s_.total} data-bone="text">
            <b>{inr(earnings.total)} </b>
            {/* Figma: the space is in the amount's run (Heavy 22) */}
            <span className={s_.totalLabel}>{earnings.totalLabel}</span>
          </p>
        </div>
        <div className={s_.split}>
          {earnings.items.map((item) => (
            <div key={item.id} className={s_.cell}>
              <a className={s_.earnCard} href={`#${item.id}`} data-bone="box">
                <span className={s_.earnMain}>
                  <span className={s_.icon}>
                    <img className={item.coin ? s_.coin : undefined} src={icon(item.icon)} width={item.coin ? 21 : 24} height={item.coin ? 21 : 24} alt="" />
                  </span>
                  <span className={s_.earnText}>
                    <span className={s_.earnAmount}>{inr(item.amount)}</span>
                    <span className={s_.earnLabel}>{item.label}</span>
                  </span>
                </span>
                <img className="chev" src={icon('/assets/icons/chev-20.svg')} width={20} height={20} alt="" />
              </a>
            </div>
          ))}
        </div>
      </div>
    </motion.section>
  );
}
