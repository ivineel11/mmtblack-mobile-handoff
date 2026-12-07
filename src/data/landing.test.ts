import { describe, expect, it } from 'vitest';
import * as landing from './landing';
import { about, benefits, bookingsLeft, compareRows, earnings, goal, headline, inr, spendLeft } from './landing';

// The landing's numbers, as Figma 3003:34009 shows them (Platinum renewal state)
describe('numbers', () => {
  it('formats rupees with Indian grouping', () => {
    expect(inr(200000)).toBe('₹2,00,000');
    expect(inr(93696)).toBe('₹93,696');
    expect(inr(2042)).toBe('₹2,042');
  });

  it('works out what is left from the goal', () => {
    expect(spendLeft).toBe(106304);
    expect(inr(spendLeft)).toBe('₹1,06,304');
    expect(bookingsLeft).toBe(1);
  });

  it('fills the spend rail with the real spend (46.8%), as on desktop', () => {
    expect(Math.round((goal.spendDone / goal.spendTarget) * 1000) / 10).toBe(46.8);
  });

  it('adds myCash and Savings up to the total', () => {
    expect(earnings.items.reduce((sum, i) => sum + i.amount, 0)).toBe(earnings.total);
  });

  it('reads the headline as in Figma, breaking after "booking"', () => {
    expect(headline.map((w) => w.text).join(' ')).toBe('Spend ₹1,06,304 & complete 1 booking by 16 Aug 27 to continue with Platinum');
    expect(headline.findIndex((w) => w.breakAfter)).toBe(5);
    expect(headline.filter((w) => w.gold).map((w) => w.text)).toEqual(['₹1,06,304', '1', 'booking']);
  });

  it('shows three benefits (eight once View more benefits opens), two tiers and the whole comparison table', () => {
    expect(benefits.items).toHaveLength(8);
    expect(benefits.shown).toBe(3);
    expect(about.tiers.map((t) => t.name)).toEqual(['Gold', 'Platinum']);
    expect(compareRows.filter((r) => r.kind === 'band')).toHaveLength(6);
    expect(compareRows.filter((r) => r.kind === 'row')).toHaveLength(14);
  });
});

// The benefit rows (Figma 3282:33393 closed, 3282:32588 open, 2026-12-04) and their details cards (section 3064:5900),
// in the same order in the carousel (3282:33359)
describe('benefit cards', () => {
  const onDisk = Object.keys(import.meta.glob('../../public/assets/{benefits,icons}/*.{webp,svg}')).map((f) => f.replace('../../public', ''));

  it('lists the rows in Figma\'s order, each with its card and icon', () => {
    expect(benefits.items.map((b) => b.id)).toEqual(['fnb-spa', 'flight-addon', 'meal-upgrade', 'hotel-credits', 'early-checkin', 'holiday-gift-cards', 'cab-addon', 'priority-support']);
    // Figma's gold renders (36 × 36 at 4x); Flight's "Used 2 times" tag is hidden
    for (const b of benefits.items) expect(b.icon, b.id).toMatch(/^\/assets\/icons\/benefit-[a-z]+@4x\.webp$/);
    expect(benefits.items.filter((b) => b.tag)).toEqual([]);
    expect(benefits.items.filter((b) => !b.details)).toEqual([]);
    for (const b of benefits.items) expect(onDisk, b.icon).toContain(b.icon);
  });

  it('has each picture cover its 270 wide frame (or sit in it, on its ground), at every width its srcset names, written out in full for the one-file preview', () => {
    for (const { id, details } of benefits.items) {
      const image = details!.image;
      // Figma's Fill: 304 wide, or 270 and more for the photos Figma fills from the raw file (2026-12-07)
      if (image.short === undefined) expect(image.width, id).toBeGreaterThanOrEqual(270);
      else expect(image.ground, id).toMatch(/^var\(--[a-z-]+\)$/); // a colour token in global.css, with its dark value
      const files = image.srcSet.split(', ').map((f: string) => f.split(' ')[0]);
      expect(files, id).toContain(image.src);
      for (const f of files) expect(onDisk, f).toContain(f);
    }
  });
});

// Every string and number on the page. Copy only ever comes from Figma, so any change here
// shows up as a difference to approve: run `npm run test:unit -- -u` once it is approved.
describe('copy', () => {
  it('matches the approved copy', () => {
    expect(landing).toMatchSnapshot();
  });
});
