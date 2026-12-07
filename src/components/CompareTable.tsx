import { motion } from 'motion/react';
import { compare, compareRows, darkCompare, type CompareRow, type CompareValue } from '../data/landing';
import { useTheme } from '../theme';
import { SECTIONS, SECTIONS_CLIP, clipStyle } from '../motion/intro';
import { useIcon } from '../icons';
import { SectionTitle } from './SectionTitle';
import s_ from './CompareTable.module.css';

function Value({ v, big }: { v: CompareValue; big?: boolean }) {
  const icon = useIcon();
  if (v === true)
    return (
      <>
        <img className={s_.tick} src={icon(big ? '/assets/icons/tick-28.svg' : '/assets/icons/tick-24.svg')} width={big ? 28 : 24} height={big ? 28 : 24} alt="" />
        <span className="srOnly">Included</span>
      </>
    );
  if (v === '-')
    return (
      <>
        <span aria-hidden="true">-</span>
        <span className="srOnly">Not included</span>
      </>
    );
  return <>{v}</>;
}

type Row = Extract<CompareRow, { kind: 'row' }>;
type Group = { band: Extract<CompareRow, { kind: 'band' }>; index: number; rows: Row[] };

/** Each category with the rows under it, so its band can stay pinned until they've scrolled by */
const groups: Group[] = compareRows.reduce<Group[]>((out, row, i) => {
  if (row.kind === 'band') out.push({ band: row, index: i, rows: [] });
  else out[out.length - 1]?.rows.push(row);
  return out;
}, []);

/**
 * Compare Tier Benefits, with the desktop's behaviour: it comes in as one piece (title and
 * table together, no stagger), the intro's last section. While the page scrolls, the title pins 28 px under
 * the app bar, the Benefits / Gold / Platinum row pins under it, and each category pins under
 * that until its rows have scrolled by. A div table (ARIA roles), because sticky rows inside a
 * <tbody> never let go at the end of their group.
 */
export function CompareTable() {
  const tiers = useTheme() === 'dark' ? darkCompare : compare;
  return (
    <motion.section className={s_.section} aria-labelledby="compare-title" style={clipStyle(SECTIONS_CLIP, SECTIONS.indexOf('compare'))}>
      <SectionTitle id="compare-title" className={s_.sectionTitle}>
        {compare.title}
      </SectionTitle>
      <div className={s_.card}>
        <div className={s_.table} role="table" aria-labelledby="compare-title" aria-colcount={3}>
          <div className={`${s_.row} ${s_.headRow}`} role="row">
            <div role="columnheader" className={`${s_.cell} ${s_.headLabel} noLiga`}>
              {compare.head}
            </div>
            {(['gold', 'platinum'] as const).map((t) => (
              <div key={t} role="columnheader" className={`${s_.cell} ${s_.headTier} ${tiers.yours === t ? s_.headYours : ''}`}>
                <span className={`${s_.tierName} noLiga`}>{tiers[t].name}</span>
                <span className={`${s_.tierNote} noLiga`}>{tiers[t].note}</span>
              </div>
            ))}
          </div>
          {groups.map((g) => (
            <div key={g.index} className={s_.group} role="rowgroup">
              <div className={`${s_.row} ${s_.bandRow}`} role="row">
                <div role="rowheader" aria-colspan={3} className={`${s_.cell} ${s_.band}`}>
                  <span className={s_.bandTitle}>{g.band.title}</span>
                  {g.band.note ? <span className={s_.bandNote}>{g.band.note}</span> : null}
                </div>
              </div>
              {g.rows.map((row, i) => (
                <RowView key={i} row={row} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </motion.section>
  );
}

function RowView({ row }: { row: Row }) {
  const cls = [s_.row, row.rule ? s_.ruled : '', row.wideNote ? s_.withWide : ''].join(' ');
  return (
    <>
      <div className={cls} role="row">
        <div role="rowheader" className={`${s_.cell} ${s_.label}`}>
          <span className={s_.labelText}>{row.label}</span>
          {row.note ? <span className={s_.labelNote}>{row.note}</span> : null}
        </div>
        <div role="cell" className={`${s_.cell} ${s_.value}`}>
          <Value v={row.gold} big={row.bigTick} />
        </div>
        <div role="cell" className={`${s_.cell} ${s_.value}`}>
          <Value v={row.platinum} big={row.bigTick} />
        </div>
      </div>
      {/* For Holidays, …: a note under its row, across all three columns */}
      {row.wideNote ? (
        <div className={`${s_.row} ${s_.wideRow}`} role="row">
          <div role="cell" aria-colspan={3} className={`${s_.cell} ${s_.wideNote}`}>
            {row.wideNote}
          </div>
        </div>
      ) : null}
    </>
  );
}
