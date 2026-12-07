import { motion, useTransform, type MotionValue } from 'motion/react';
import { RollingNumber } from './RollingNumber';
import { goal, headline, inr } from '../data/landing';
import { NUMBERS, NUMBERS_CLIP, SECTIONS, SECTIONS_CLIP, clipStyle, clipValue } from '../motion/intro';
import { useTuning } from '../motion/tuning';
import { useIcon } from '../icons';
import { useTheme } from '../theme';
import s_ from './ProgressCard.module.css';

/**
 * The renewal progress card (Figma 3003:34009 "Progress card"): Spend details, the first of the
 * intro's sections. It enters in one piece (the Sections bar on the timeline). Inside it only the
 * two meters move (Vineel, 2026-11-30): Completed Spends, then Completed Bookings, each number
 * rolling up to its value while its bar fills (the Numbers bar, one clip per meter, so the two
 * land together). The headline amount stays still.
 */
export function ProgressCard() {
  const icon = useIcon();
  const periodLabel = useTheme() === 'dark' ? goal.darkPeriodLabel : goal.periodLabel;
  const spendPct = (goal.spendDone / goal.spendTarget) * 100;
  const { numbers, numbersOn } = useTuning();
  // Numbers · Roll up off: the final values as plain text and the bars full, nothing moves
  const roll = (n: (typeof NUMBERS)[number], to: number, format: (v: number) => string = inr) =>
    numbersOn ? <RollingNumber clip={NUMBERS_CLIP} index={NUMBERS.indexOf(n)} to={to} style={numbers} format={format} /> : format(to);
  // How far each meter has got, 0 → 1, at the playhead
  const spends = clipValue(NUMBERS_CLIP, 'count', NUMBERS.indexOf('spends'));
  const bookings = clipValue(NUMBERS_CLIP, 'count', NUMBERS.indexOf('bookings'));
  // The spends rail slides in from its left edge to the real spend (transform only)
  const railX = useTransform(spends, (f) => `${(Math.min(1, Math.max(0, f)) - 1) * 101}%`);

  return (
    <motion.section className={s_.card} aria-labelledby="progress-headline" style={clipStyle(SECTIONS_CLIP, SECTIONS.indexOf('spend'))} data-bone="card" data-entry="spend">
      <span className={s_.surface} aria-hidden="true" />

      <div className={s_.head}>
        {/* Words stay inline (so kerning and line breaks match Figma): fade + blur only */}
        <h1 id="progress-headline" className={`${s_.headline} noLiga`} data-bone="text">
          {headline.map((w, i) => (
            <span key={i}>
              <span className={w.gold ? s_.gold : undefined}>{w.text}</span>
              {/* Figma breaks the line after "booking" */}
              {w.breakAfter ? <br /> : i < headline.length - 1 ? ' ' : null}
            </span>
          ))}
        </h1>
        <hr className={s_.divider} />
      </div>

      <div className={s_.details}>
        <div className={s_.meter}>
          <p className={s_.period} data-bone="box">
            <img src={icon('/assets/icons/calendar-20.svg')} width={20} height={20} alt="" />
            {periodLabel}
          </p>
          <div className={s_.tracks}>
            <div className={s_.track}>
              <p className={s_.trackLabel}>
                <span data-bone="text">Completed Spends</span>
                <span className={s_.trackValue} data-bone="text">
                  <b>{roll('spends', goal.spendDone)}</b> / {inr(goal.spendTarget)}
                </span>
              </p>
              <div
                className={s_.rail}
                data-bone="box"
                role="progressbar"
                aria-label="Completed spends"
                aria-valuemin={0}
                aria-valuemax={goal.spendTarget}
                aria-valuenow={goal.spendDone}
                aria-valuetext={`${inr(goal.spendDone)} of ${inr(goal.spendTarget)}`}
              >
                {/* The real spend (46.8%), as on desktop, not Figma's drawn width */}
                <motion.div className={s_.railFill} style={{ width: `${spendPct}%`, ...(numbersOn ? { x: railX } : {}) }} />
              </div>
            </div>
            <div className={s_.track}>
              <p className={`${s_.trackLabel} ${s_.apart}`}>
                <span data-bone="text">Completed Bookings</span>
                <span className={s_.trackValue} data-bone="text">
                  <b>{roll('bookings', goal.bookingsDone, String)}</b> of {goal.bookingsTarget}
                </span>
              </p>
              <div
                className={s_.segments}
                role="progressbar"
                aria-label="Completed bookings"
                aria-valuemin={0}
                aria-valuemax={goal.bookingsTarget}
                aria-valuenow={goal.bookingsDone}
              >
                {Array.from({ length: goal.bookingsTarget }, (_, i) => (
                  <span key={i} className={s_.segment} data-bone="box">
                    {i < goal.bookingsDone ? numbersOn ? <SegmentFill progress={bookings} index={i} /> : <span className={s_.segmentFill} /> : null}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className={s_.linkRow}>
          <a className={`${s_.link} hit`} href="#spend-details" data-bone="text">
            {goal.detailsCta}
            <img className="chev" src={icon('/assets/icons/chev-18-gold.svg')} width={18} height={18} alt="" />
          </a>
        </div>
      </div>
    </motion.section>
  );
}

/**
 * A done booking segment, filling from its left edge as the bookings meter passes it: with 3 done, the first fills over
 * the first third of the meter, the second over the next (as the rolling digit passes 1, then 2), and so on.
 */
function SegmentFill({ progress, index }: { progress: MotionValue<number>; index: number }) {
  const x = useTransform(progress, (f) => `${(Math.min(1, Math.max(0, f * goal.bookingsDone - index)) - 1) * 101}%`);
  return <motion.span className={s_.segmentFill} style={{ x }} />;
}
