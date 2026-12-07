import { useLayoutEffect, useRef } from 'react';
import { useMotionValueEvent } from 'motion/react';
import { inr } from '../data/landing';
import { clipValue } from '../motion/intro';
import s_ from './RollingNumber.module.css';

/**
 * An amount driven by a timeline clip's `count` (0 → 1 of the way to `to`): rupees by
 * default, or any other `format` (the bookings count is a plain number). `index` picks the
 * item of a staggered clip (the Numbers bar: headline, spends, bookings).
 *
 * roll:  every digit rolls up from 0 to its final digit, like a counter wheel, and the
 *        leading digits fade in as they start (close to the NumberFlow roll used before
 *        the intro moved onto the timeline). The width is the final number's from the
 *        start, so "/ ₹2,00,000" never shifts.
 * count: the amount counts up from ₹0.
 *
 * Both are pure functions of the playhead, so the dock can scrub them. Once finished it
 * is plain text again, identical to the Figma build.
 */
const GAP = 1.35;

type Props = { clip: string; index?: number; to: number; style: 'roll' | 'count'; format?: (n: number) => string };

export function RollingNumber({ clip, index, to, style, format = inr }: Props) {
  const count = clipValue(clip, 'count', index);
  const final = format(to);
  const chars = [...final];
  // Digit index from the right (ones = 0) for each character; -1 for ₹ and commas
  const fromRight: number[] = [];
  let k = 0;
  for (let i = chars.length - 1; i >= 0; i--) fromRight[i] = /\d/.test(chars[i]) ? k++ : -1;

  const root = useRef<HTMLSpanElement>(null);
  const draw = (raw: number) => {
    const el = root.current;
    if (!el) return;
    const p = Math.min(1, Math.max(0, raw));
    const plain = el.querySelector('[data-count]') as HTMLElement;
    if (style === 'count' || p >= 1) {
      // Count mode, or a finished roll: plain text, exactly as in the Figma build
      el.dataset.mode = 'count';
      plain.textContent = format(Math.round(to * p));
      return;
    }
    el.dataset.mode = 'roll';
    const fade = Math.min(1, p / 0.35);
    // Digits on the strip sit GAP line-heights apart, so the ones above and below stay out
    // of sight mid-roll; the strip is shifted so each one lands exactly on the text line
    const line = parseFloat(getComputedStyle(el).lineHeight) || 24;
    const cell = line * GAP;
    el.querySelectorAll<HTMLElement>('[data-col]').forEach((col) => {
      const d = Number(col.dataset.digit);
      const n = Number(col.dataset.k);
      const strip = col.firstElementChild!.nextElementSibling as HTMLElement;
      const v = d * p;
      strip.style.setProperty('--cell', `${cell}px`);
      strip.style.transform = `translateY(${-(cell - line) / 2 - v * cell}px)`;
      // 0 when a digit sits exactly in place, 1 half-way between two: softens the edges
      // only while a digit is between positions, so it lands crisp
      const f = v - Math.floor(v);
      col.style.setProperty('--m', String(Math.min(f, 1 - f) * 2));
      col.style.opacity = n === 0 ? '1' : String(fade);
    });
    el.querySelectorAll<HTMLElement>('[data-sep]').forEach((sep) => (sep.style.opacity = String(fade)));
  };
  useMotionValueEvent(count, 'change', draw);
  useLayoutEffect(() => draw(count.get()));

  return (
    <span ref={root} className={s_.root} data-mode="count">
      <span className="srOnly">{final}</span>
      <span aria-hidden="true" className={s_.count} data-count="">
        {final}
      </span>
      <span aria-hidden="true" className={s_.digits}>
        {chars.map((ch, i) =>
          fromRight[i] >= 0 ? (
            <span key={i} className={s_.col} data-col="" data-digit={ch} data-k={fromRight[i]}>
              <span className={s_.ghost}>{ch}</span>
              <span className={s_.strip}>
                {'0123456789'.split('').map((n) => (
                  <span key={n}>{n}</span>
                ))}
              </span>
            </span>
          ) : (
            <span key={i} data-sep={i === 0 ? undefined : ''}>
              {ch}
            </span>
          ),
        )}
      </span>
    </span>
  );
}
