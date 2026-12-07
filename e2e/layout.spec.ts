import { expect, test } from '@playwright/test';
import { box, open, pageHeight, revealAll, scrollTo, sel } from './helpers';

// Positions from Figma "Black Member Landing Screen" 3003:34009 (360 x 3247), page px, with the Benefits list as
// "Benefits - Default State" 3282:32933 draws it since 2026-12-04 (rows 64 each, Flight's tag hidden: 243 tall, so
// everything under it sits 56 higher than in 3003:34009: 42 from 2026-11-29, 14 more since). The Earnings card's period
// (Figma 3280:24050, 2026-12-07) makes the card 186 and moves everything under it 20 lower; Figma's 3280:23996 has the
// card 182 (16 lower) as it also sets the total 20/28, which the build keeps at 22/32.
const FIGMA = {
  brandGem: [152, 60, 56, 56],
  progress: [16, 234, 328, 345],
  earningsCard: [16, 657, 328, 186],
  benefitsList: [16, 921, 328, 243], // Figma 3282:33396 (closed; open it is 442, 3282:32588)
  aboutTile: [16, 1242, 328, 262],
  tierCards: [
    [32, 1314, 221, 138],
    [269, 1314, 238, 138],
  ],
  compareTable: [16, 1582, 328, 1596],
  // The footer (Figma 3259:20838, 2026-12-07): 24 under Compare, 18 tall, then 16 + the navigation bar
  footer: [0, 3202, 360, 18],
  // 3003:34009 is still 3247 tall in Figma; with 3282:32933's list and 3259:20838's footer the content ends at 3240
  // (3211 before the footer), 3260 with the Earnings period
  page: 3260,
};

/** Figma's box at zoom k, in a column that starts `left` px from the screen's edge */
const scaled = (b: number[], k: number, left = 0) => [left + b[0] * k, b[1] * k, b[2] * k, b[3] * k];
// At 360, within half a pixel. Zoomed, Chrome snaps each line's height down to its layout
// grid (1/64 px), so lower down the page boxes sit up to ~2.5 px high (under 0.1%).
const TOLERANCE = 3;
const near = (a: number[], b: number[], k: number) => a.every((v, i) => Math.abs(v - b[i]) <= (k === 1 ? 0.5 : TOLERANCE));

// Grow with width (Vineel, 2026-11-25): 360 is Figma 1:1, wider phones zoom the whole page
// up to 440 (122%), narrower ones shrink to fit; a wider screen keeps the 440 look, centred.
const sizes = [
  { name: '360 (Figma)', width: 360, k: 1, left: 0 },
  { name: '440 (122%)', width: 440, k: 1.2222, left: 0 },
  { name: '412', width: 412, k: 1.1444, left: 0 },
  { name: '320 (shrinks)', width: 320, k: 0.8889, left: 0 },
  { name: '800 (foldable: the 440 look, centred)', width: 800, k: 1.2222, left: 180 },
];

for (const { name, width, k, left } of sizes) {
  test.describe(`${name}`, () => {
    test.use({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });

    test('every section sits where Figma puts it', async ({ page }) => {
      // Full screen, as on a phone (a window over 600 wide would show the preview phone)
      await open(page, '/?bars=show&screen=full');
      await revealAll(page);
      for (const key of ['brandGem', 'progress', 'earningsCard', 'benefitsList', 'aboutTile', 'compareTable', 'footer'] as const) {
        const got = await box(page, sel[key]);
        const want = scaled(FIGMA[key], k, left);
        expect.soft(near(got, want, k), `${key}: ${got} vs Figma ${want}`).toBe(true);
      }
      expect(Math.abs((await pageHeight(page)) - FIGMA.page * k)).toBeLessThanOrEqual(k === 1 ? 0 : TOLERANCE);
    });
  });
}

test.describe('360 details', () => {
  test.use({ reducedMotion: 'reduce' });

  // Figma 3113:710 (2026-12-04): the full year in the header and the period chip (the headline keeps Figma's 16 Aug 27),
  // and the spend rail and booking segments one flat gold
  test('light mode: the dates in full and the rails flat gold', async ({ page }) => {
    await open(page, '/?bars=show&theme=light');
    await expect(page.locator('header p').last()).toHaveText('16 Aug 2024 - 16 Aug 2027');
    await expect(page.locator('header p').last()).toHaveCSS('font-weight', '400');
    await expect(page.locator(`${sel.progress} [class*="period"]`)).toHaveText('From 16 Aug 2026 till today');
    await expect(page.locator('#progress-headline')).toContainText('by 16 Aug 27 to continue');
    const rails = await page.evaluate((s) =>
      [...document.querySelectorAll(`${s} [class*="railFill"], ${s} [class*="segmentFill"]`)].map((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).backgroundImage]),
    sel.progress);
    expect(rails).toHaveLength(4);
    for (const r of rails) expect(r).toEqual(['rgb(195, 152, 75)', 'none']);
  });

  test('tier cards, both in a row that scrolls sideways', async ({ page }) => {
    await open(page);
    await revealAll(page);
    const cards = await page.evaluate((s) => {
      const top = document.querySelector('[data-page]')!.getBoundingClientRect().top;
      return [...document.querySelectorAll(s)].map((e) => {
        const r = e.getBoundingClientRect();
        return [r.x, r.y - top, r.width, r.height];
      });
    }, sel.tierCards);
    expect(cards).toEqual(FIGMA.tierCards);
  });

  test('Compare pins its title 28 px under the app bar, then its header row and current category', async ({ page }) => {
    await open(page);
    await revealAll(page);
    // A category pinned in each: Assured myCash, Hotels and Homestays, Holidays
    for (const y of [1560, 1900, 2480]) {
      await scrollTo(page, y);
      const pins = await page.evaluate(() => {
        const title = document.getElementById('compare-title')!.getBoundingClientRect().top;
        const head = document.querySelector('[role="table"] > [role="row"]')!.getBoundingClientRect();
        const bands = [...document.querySelectorAll('[role="rowgroup"] > [role="row"]:first-child')].map((e) => e.getBoundingClientRect().top);
        return { title, head: head.top, below: head.bottom, bands };
      });
      // Status bar 40 + app bar 56 = 96, then a 28 px gap (Vineel); the title is 42 tall; the header row 70
      expect(pins.title).toBe(124);
      expect(pins.head).toBe(166);
      expect(pins.below).toBe(236);
      // The category whose rows are passing sits right under the header row
      expect(pins.bands).toContain(236);
    }
  });

  test('the app bar is clear at the top and turns white with the title once the page scrolls under it', async ({ page }) => {
    await open(page);
    const read = () =>
      page.evaluate((s) => ({
        fill: Number(getComputedStyle(document.querySelector(s.barFill)!).opacity),
        title: Number(getComputedStyle(document.querySelector(s.barTitle)!).opacity),
      }), sel);
    expect(await read()).toEqual({ fill: 0, title: 0 });
    // Figma's scrolled state (3003:34451): the page moved up 110
    await scrollTo(page, 110);
    expect(await read()).toEqual({ fill: 1, title: 1 });
    await scrollTo(page, 0);
    expect(await read()).toEqual({ fill: 0, title: 0 });
  });

  test('pulling past the top (Safari pull to refresh) leaves the app bar clear', async ({ page }) => {
    await open(page);
    // Safari reports the rubber band as a scroll position above the top; Chromium can't scroll there, so fake it
    await page.evaluate(() => {
      const scroller = document.querySelector<HTMLElement>('[data-page]')!.parentElement!;
      Object.defineProperty(scroller, 'scrollTop', { configurable: true, get: () => -120 });
      scroller.dispatchEvent(new Event('scroll'));
    });
    await page.waitForTimeout(300);
    const state = await page.evaluate((s) => ({
      fill: Number(getComputedStyle(document.querySelector(s.barFill)!).opacity),
      title: Number(getComputedStyle(document.querySelector(s.barTitle)!).opacity),
    }), sel);
    expect(state).toEqual({ fill: 0, title: 0 });
  });
});
