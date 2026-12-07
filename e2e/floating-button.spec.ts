import { expect, test, type Page } from '@playwright/test';
import { open, scrollTo } from './helpers';

// The floating button: Figma 3298:5553 "Floating Button Implementation" (3259:20363 open, 3259:20804 minimized), Vineel,
// 2026-12-05. It comes in after the intro, slides away once the page scrolls and back at the top; a tap scrolls to
// Your Membership Benefits and it stays away for the rest of the visit.

const dock = '[data-floating-button]';
const button = `${dock} button`;

/** A box on the phone screen in Figma px: [x, y, width, height] */
const onScreen = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const scroller = document.querySelector('[data-page]')!.parentElement!;
    const screen = scroller.getBoundingClientRect();
    const k = screen.width / 360;
    const r = document.querySelector(s)!.getBoundingClientRect();
    return [r.x - screen.x, r.y - screen.y, r.width, r.height].map((v) => Math.round((v / k) * 100) / 100);
  }, selector);

const float = (page: Page) => page.locator(dock).locator('> div');

/** It has come in, opened, and is taking taps */
async function arrived(page: Page) {
  await expect(page.locator(dock)).toHaveAttribute('data-live', 'true', { timeout: 15_000 });
  await expect(float(page)).toHaveCSS('opacity', '1');
  await expect(page.locator(`${button} > span`)).toHaveCSS('clip-path', 'inset(0px round 100px)', { timeout: 5000 });
}

async function away(page: Page) {
  await expect(page.locator(dock)).not.toHaveAttribute('data-live');
  await expect(float(page)).toHaveCSS('opacity', '0');
}

test.describe('floating button', () => {
  test("comes in after the intro, open, where Figma puts it", async ({ page }) => {
    await open(page);
    await arrived(page);
    await expect(page.locator(button)).toHaveText('Explore New Benefits');
    const [x, y, w, h] = await onScreen(page, button);
    // Figma 3259:20363 (2026-12-07): 85, 720, 191 x 40 (centred, 16 above the navigation bar; 89 and 183 before)
    expect(Math.abs(x - 85)).toBeLessThanOrEqual(1);
    expect(y).toBeCloseTo(720, 0);
    expect(Math.abs(w - 191)).toBeLessThanOrEqual(1);
    expect(h).toBe(40);
    // The label 16 in, the arrow 12 from the right
    const [lx, ly] = await onScreen(page, `${button} > span > span:nth-child(2)`);
    expect(Math.abs(lx - 101)).toBeLessThanOrEqual(1);
    expect(ly).toBeCloseTo(730, 0);
    const [ax, ay, aw] = await onScreen(page, `${button} svg`);
    expect(Math.abs(ax - 240)).toBeLessThanOrEqual(1);
    expect(ay).toBeCloseTo(728, 0);
    expect(aw).toBe(24);
    // Figma's gold and glow
    await expect(page.locator(`${button} > span > span:first-child`)).toHaveCSS('background-image', 'linear-gradient(90deg, rgb(175, 123, 62) 0%, rgb(112, 63, 3) 100%)');
    await expect(float(page)).toHaveCSS('filter', 'drop-shadow(rgba(221, 149, 65, 0.7) 0px 1px 6px)');
  });

  test('slides away as the page scrolls and comes back only at the top', async ({ page }) => {
    await open(page);
    await arrived(page);
    await scrollTo(page, 300);
    await away(page);
    await scrollTo(page, 120);
    await away(page);
    await scrollTo(page, 0);
    await arrived(page);
  });

  test('comes back to the top twice, then stays away for the visit', async ({ page }) => {
    await open(page);
    await arrived(page);
    for (let i = 0; i < 2; i++) {
      await scrollTo(page, 300);
      await away(page);
      await scrollTo(page, 0);
      await arrived(page);
    }
    // The third time back at the top, it doesn't come back
    await scrollTo(page, 300);
    await away(page);
    await scrollTo(page, 0);
    await page.waitForTimeout(600);
    await away(page);
    // ...until a reload
    await open(page);
    await arrived(page);
  });

  test('once the member has tapped a benefit row, it stays away, even back at the top', async ({ page }) => {
    await open(page);
    await arrived(page);
    // Scrolling down to the benefits and back without a tap still brings it back
    const title = await onScreen(page, '#benefits-title').then((b) => b[1]);
    await scrollTo(page, title - 124);
    await away(page);
    await scrollTo(page, 0);
    await arrived(page);
    // A tap on a benefit row (its details card opens) counts as explored
    await scrollTo(page, title - 124);
    await page.locator('[data-page] button[data-benefit]').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await scrollTo(page, 0);
    await page.waitForTimeout(600);
    await away(page);
    // ...until a reload
    await open(page);
    await arrived(page);
  });

  test('a tap scrolls to Your Membership Benefits and it stays away, even back at the top', async ({ page }) => {
    await open(page);
    await arrived(page);
    await page.locator(button).click();
    await away(page);
    // The title lands 28 under the app bar (96), as Compare's pins
    await expect.poll(() => onScreen(page, '#benefits-title').then((b) => Math.round(b[1])), { timeout: 5000 }).toBe(124);
    await expect(page.locator('#benefits-title')).toBeFocused();
    await scrollTo(page, 0);
    await page.waitForTimeout(600);
    await away(page);
  });

  test('a reload brings it back', async ({ page }) => {
    await open(page);
    await arrived(page);
    await page.locator(button).click();
    await away(page);
    await open(page);
    await arrived(page);
  });

  test('with reduced motion it is simply there, and fades instead of sliding', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await arrived(page);
    await expect(float(page)).toHaveCSS('transform', 'none');
    await scrollTo(page, 300);
    await away(page);
    await expect(float(page)).toHaveCSS('transform', 'none');
    await scrollTo(page, 0);
    await arrived(page);
    // The tap jumps straight there
    await page.locator(button).click();
    expect(Math.round((await onScreen(page, '#benefits-title'))[1])).toBe(124);
  });
});
