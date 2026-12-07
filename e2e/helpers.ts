import { expect, type Page } from '@playwright/test';

/** Figma's frame (Black Member Landing Screen 3003:34009) and the phone sizes we check */
export const PHONE = { width: 360, height: 800 } as const;

export const sel = {
  brandGem: '[data-brand-gem]',
  progress: 'section[aria-labelledby="progress-headline"]',
  earningsCard: '#earnings-title + *',
  benefitsSection: 'section[aria-labelledby="benefits-title"]',
  benefitsList: '#benefits-title + *',
  aboutTile: '#about-title + *',
  tierCards: 'ul[aria-label="MMTBLACK tiers"] > li',
  compareTable: '[role="table"]',
  footer: 'main footer',
  barFill: '[data-bar-fill]',
  barTitle: '[data-bar-title]',
};

/**
 * Open the landing and wait for the first screen to be ready (fonts in, intro started).
 * `?bars=show` draws Figma's Android status and navigation bars, as the frame does.
 */
export async function open(page: Page, path = '/?bars=show') {
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 });
}

/** The phone screen's scroll container: the page scrolls inside it (App.tsx) */
const scroller = (page: Page) => page.locator('[data-page]').locator('..');

/** Scroll the page to `y` in Figma px (the zoom grows them), or to the end */
export async function scrollTo(page: Page, y: number | 'end') {
  await scroller(page).evaluate((el, y) => {
    const k = Number(getComputedStyle(el.querySelector('[data-page]')!).zoom) || 1;
    el.scrollTop = y === 'end' ? el.scrollHeight : y * k;
  }, y);
  await page.waitForTimeout(400);
}

/** Scroll the whole page once, top to bottom, then go back up */
export async function revealAll(page: Page) {
  const [height, step] = await scroller(page).evaluate((el) => [el.scrollHeight, el.clientHeight / 2]);
  for (let y = 0; y <= height; y += step) {
    await scroller(page).evaluate((el, y) => (el.scrollTop = y), y);
    await page.waitForTimeout(60);
  }
  await scroller(page).evaluate((el) => (el.scrollTop = 0));
  await page.waitForTimeout(400);
}

/** An element's box on the page in screen px: [x, y, width, height], y measured from the top of the page */
export function box(page: Page, selector: string) {
  return page.evaluate((s) => {
    const el = document.querySelector(s)!;
    const top = document.querySelector('[data-page]')!.getBoundingClientRect().top;
    const r = el.getBoundingClientRect();
    return [r.x, r.y - top, r.width, r.height].map((v) => Math.round(v * 100) / 100);
  }, selector);
}

/** The page's full height in screen px */
export const pageHeight = (page: Page) => page.evaluate(() => Math.round(document.querySelector('[data-page]')!.getBoundingClientRect().height * 100) / 100);

/**
 * Scroll so the Benefits list's top sits at 162, as in the Figma list views (3054:503, 3064:7094), once its section has
 * come in: the intro's cascade brings the whole section in, rising, after the page enters (Sections · Spend → Compare)
 */
export async function toList(page: Page) {
  const place = () =>
    page.evaluate(() => {
      const scroller = document.querySelector('[data-page]')!.parentElement!;
      const k = Number(getComputedStyle(document.querySelector('[data-page]')!).zoom) || 1;
      scroller.scrollTop += document.querySelector('#benefits-title + *')!.getBoundingClientRect().top - 162 * k;
    });
  const section = page.locator(sel.benefitsSection);
  await expect(section).toHaveCSS('opacity', '1', { timeout: 10_000 });
  await expect(section).toHaveCSS('transform', 'none', { timeout: 5000 }); // its rise has settled
  // And the section after it (About MMTBLACK, the next in the cascade), which the list's tests measure as it slides
  await expect(page.locator('section[aria-labelledby="about-title"]')).toHaveCSS('transform', 'none', { timeout: 5000 });
  await place();
}
