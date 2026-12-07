import { expect, test, type Page } from '@playwright/test';
import { open, sel, toList } from './helpers';

// View more benefits: Figma "Benefits - Default State" 3282:32933 (list 3282:33396, 243 tall) and "Benefits - Expanded
// State" 3282:32502 (list 3282:32588, 572 tall since the two new benefits of 2026-12-07). A tap opens the list to its
// other five rows and turns the chevron up; another tap closes it again.

const more = 'button[aria-controls="more-benefits"]';
const newRows = ['hotel-credits', 'early-checkin', 'holiday-gift-cards', 'cab-addon', 'priority-support'];

const rect = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 100) / 100);
  });

/** The chevron's turn in degrees (90 = down, -90 = up) */
const chevron = (page: Page) => page.locator(`${more} img`).evaluate((el) => getComputedStyle(el).rotate);

/** The list has finished opening or closing: its window, the slide below it and the rows' entrance have all ended
 *  (the list's own box is laid out at once, so its size alone doesn't say) */
const settled = async (page: Page) => {
  let last = '';
  await expect
    .poll(async () => {
      const now = await page.evaluate((s) => {
        const list = document.querySelector(s)!;
        const below = list.closest('section')!.nextElementSibling!;
        const running = [...list.getAnimations({ subtree: true }), ...below.getAnimations()].filter((a) => a.playState === 'running').length;
        const rows = [...list.querySelectorAll('li, button')].map((e) => JSON.stringify(e.getBoundingClientRect()));
        return running ? `running ${Math.random()}` : JSON.stringify([list.getBoundingClientRect(), rows]);
      }, sel.benefitsList);
      const still = now === last;
      last = now;
      return still;
    }, { timeout: 5000, intervals: [150] })
    .toBe(true);
};

test.describe('view more benefits', () => {
  test.beforeEach(async ({ page }) => {
    await open(page);
    await toList(page);
  });

  test('closed, the list shows three rows and View more benefits with its chevron down', async ({ page }) => {
    expect(await rect(page, sel.benefitsList)).toEqual([16, 162, 328, 243]);
    expect(await rect(page, more)).toEqual([16, 357, 328, 48]);
    await expect(page.locator(more)).toHaveText('View more benefits');
    await expect(page.locator(more)).toHaveAttribute('aria-expanded', 'false');
    expect(await chevron(page)).toBe('90deg');
    // The other rows take no room, taps or focus
    expect(await page.locator('#more-benefits').evaluate((el) => [(el as HTMLElement).inert, el.getBoundingClientRect().height])).toEqual([true, 0]);
  });

  test('a tap opens it to all eight rows, where Figma puts them, with the chevron up', async ({ page }) => {
    const about = (await rect(page, sel.aboutTile))[1];
    await page.locator(more).click();
    await settled(page);
    expect(await rect(page, sel.benefitsList)).toEqual([16, 162, 328, 572]);
    // Each row after a 1 px rule: 64 each, Cab's 68 (its title wraps), and View more benefits 48
    const rows = await Promise.all(newRows.map((id) => rect(page, `[data-benefit="${id}"]`)));
    expect(rows).toEqual([
      [16, 357, 328, 64],
      [16, 422, 328, 64],
      [16, 487, 328, 64],
      [16, 552, 328, 68],
      [16, 621, 328, 64],
    ]);
    expect(await rect(page, more)).toEqual([16, 686, 328, 48]);
    for (const id of newRows) await expect(page.locator(`li:has([data-benefit="${id}"])`)).toHaveCSS('opacity', '1');
    await expect(page.locator(more)).toHaveAttribute('aria-expanded', 'true');
    expect(await chevron(page)).toBe('-90deg');
    // The sections below move down with it
    expect((await rect(page, sel.aboutTile))[1]).toBe(about + 329);
  });

  test('a second tap closes it again', async ({ page }) => {
    await page.locator(more).click();
    await settled(page);
    await page.locator(more).click();
    await settled(page);
    expect(await rect(page, sel.benefitsList)).toEqual([16, 162, 328, 243]);
    await expect(page.locator(more)).toHaveAttribute('aria-expanded', 'false');
    expect(await chevron(page)).toBe('90deg');
    expect(await page.locator('#more-benefits').evaluate((el) => (el as HTMLElement).inert)).toBe(true);
  });

  test('each new row grows into its own card, in its place in the carousel, and goes back into its row', async ({ page }) => {
    await page.locator(more).click();
    await settled(page);
    // Figma "Benefit Details 4, 5 and 6 in Focus" and the new cards (3339:20996): every card after the first centred, the
    // last against the right margin
    const cards = {
      'hotel-credits': { x: 33, title: 'Enjoy complimentary hotel credits on participating hotels' },
      'early-checkin': { x: 33, title: 'Check-in flexibility that can enhance your stay experience' },
      'holiday-gift-cards': { x: 33, title: 'Gift cards that can help save more on your next holiday' },
      'cab-addon': { x: 33, title: 'Cab discounts that you can avail on your next trip' },
      'priority-support': { x: 50, title: 'Priority customer support' },
    } as const;
    // The new cards' pictures: the gift cards 256 × 285 in the middle of the 270 × 364 frame (Figma 3339:21002); the
    // support photo 370 square over the 270 × 370 frame, the middle showing
    const pictures: Record<string, number[]> = {
      'holiday-gift-cards': [33 + 12 + 7, 126 + 39.5, 256, 285],
      'priority-support': [50 + 12 - 50, 126, 370, 370],
    };
    for (const id of newRows) {
      const row = `[data-page] [data-benefit="${id}"]`;
      const c = cards[id as keyof typeof cards];
      await page.locator(row).click();
      await expect(page.getByRole('dialog')).toHaveAccessibleName(c.title);
      await expect.poll(() => rect(page, '[data-active]'), { timeout: 3000 }).toEqual([c.x, 114, 294, 572]);
      if (pictures[id]) expect(await rect(page, '[data-active] img[srcset]')).toEqual(pictures[id]);
      await page.keyboard.press('Escape');
      await expect(page.locator('[role="dialog"]')).toHaveCount(0, { timeout: 3000 });
      await expect(page.locator(row)).toBeFocused();
    }
  });
});

test.describe('view more benefits, reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('opens and closes at once, the rows only fading', async ({ page }) => {
    await open(page);
    await toList(page);
    await page.locator(more).click();
    // No growing: the list is at its open height on the next frame
    await page.waitForTimeout(50);
    expect(await rect(page, sel.benefitsList)).toEqual([16, 162, 328, 572]);
    await expect(page.locator(`li:has([data-benefit="priority-support"])`)).toHaveCSS('opacity', '1', { timeout: 2000 });
    expect(await rect(page, '[data-benefit="cab-addon"]')).toEqual([16, 552, 328, 68]);
    expect(await rect(page, '[data-benefit="priority-support"]')).toEqual([16, 621, 328, 64]);
    await page.locator(more).click();
    await page.waitForTimeout(50);
    expect(await rect(page, sel.benefitsList)).toEqual([16, 162, 328, 243]);
  });
});
