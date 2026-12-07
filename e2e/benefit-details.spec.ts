import { expect, test, type Page } from '@playwright/test';
import { open, toList } from './helpers';

// Your Membership Benefits → the details carousel (Figma 3282:33359 "Benefit Details Interaction", 2026-12-04): every
// benefit's card in one row, in the list's order. A tap grows the row into its card in its place in the row, the cards
// beside it slide in, a swipe brings the others into focus, and it shrinks back into the row of the card in focus.

// The close, pull and turn-round checks use F&B; the other cards share its code
const row = '[data-page] [data-benefit="fnb-spa"]';
const dialog = '[role="dialog"]';
const active = '[data-active]';

const rect = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 100) / 100);
  });

/** Each card's white surface as drawn: [left, top, bottom] (its height follows the row) */
const cards = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-slot]')].map((el) => {
      const top = el.querySelector('[class*="whiteTop"]')!.getBoundingClientRect();
      const bottom = el.querySelector('[class*="whiteBottom"]')!.getBoundingClientRect();
      return [top.left, top.top, bottom.bottom].map((v) => Math.round(v * 100) / 100);
    }),
  );

/** The carousel has stopped moving */
const settled = async (page: Page) => {
  let last = '';
  await expect
    .poll(async () => {
      const now = JSON.stringify([await rect(page, active), await cards(page), await page.locator('[data-surface]').evaluate((el) => getComputedStyle(el.parentElement!).visibility)]);
      const still = now === last;
      last = now;
      return still;
    }, { timeout: 5000, intervals: [150] })
    .toBe(true);
};

/** A horizontal drag across the row, `steps` moves of `dx / steps` px */
async function swipe(page: Page, from: [number, number], dx: number, steps = 10, release = true) {
  await page.mouse.move(...from);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) await page.mouse.move(from[0] + (dx * i) / steps, from[1]);
  if (release) await page.mouse.up();
}

test.describe('benefit details carousel', () => {
  test.beforeEach(async ({ page }) => {
    await open(page);
    await toList(page);
  });

  // The first three rows and their cards, where Figma puts them ("Benefit Details 1, 2 and 3 in Focus"): the first card
  // against the left margin, the others centred; each 294 × 572 at y 114, its picture's frame as tall as the copy leaves
  // it (F&B 344 with a two-line title and three-line text, Flight 390 with one line), the picture centred over it: 304
  // wide, or Flight's new photo (2026-12-07) exactly the frame's 270
  const shown = [
    { id: 'fnb-spa', row: [16, 162, 328, 64], x: 16, picture: [304, 344], title: [486, 52], text: [546, 60], name: 'Enjoy Spa and dining discounts on participating hotels', src: 'fnb-spa' },
    { id: 'flight-addon', row: [16, 227, 328, 64], x: 33, picture: [270, 390], title: [532, 26], text: [566, 40], name: '1 flight add-on discount availed', src: 'flight-addon' },
    { id: 'meal-upgrade', row: [16, 292, 328, 64], x: 33, picture: [304, 364], title: [506, 52], text: [566, 40], name: 'Relish free meals at participating hotels', src: 'meal-upgrade' },
  ];
  shown.forEach((c, i) => {
    test(`a tap grows the ${c.id} row into its card, in its place in the row, where Figma puts it`, async ({ page }) => {
      const row = `[data-page] [data-benefit="${c.id}"]`;
      expect(await rect(page, row)).toEqual(c.row);
      await page.locator(row).click();
      await settled(page);
      await expect(page.locator(active)).toHaveAttribute('data-slot', String(i));
      expect(await rect(page, active)).toEqual([c.x, 114, 294, 572]);
      // The picture's frame 12 in, 270 wide; the picture centred over it
      const [pw, ph] = c.picture;
      expect(await rect(page, `${active} img[srcset]`)).toEqual([c.x + 12 - (pw - 270) / 2, 126, pw, ph]);
      expect(await page.locator(`${active} img[srcset]`).evaluate((el) => (el as HTMLImageElement).currentSrc)).toContain(`/assets/benefits/${c.src}-`);
      expect(await rect(page, `${active} h2`)).toEqual([c.x + 16, c.title[0], 262, c.title[1]]);
      expect(await rect(page, `${active} p`)).toEqual([c.x + 16, c.text[0], 262, c.text[1]]);
      // Figma hid the close button (2026-12-07): the one button is Okay, Got It
      await expect(page.locator(`${active} button`)).toHaveCount(1);
      expect(await rect(page, `${active} button`)).toEqual([c.x + 16, 626, 262, 40]);
      await expect(page.getByRole('dialog')).toHaveAccessibleName(c.name);
      // The cards beside it, 16 apart and 472 tall (50 in at the top and bottom)
      const row6 = await cards(page);
      expect(row6[i]).toEqual([c.x, 114, 686]);
      expect(row6[i + 1]).toEqual([c.x + 310, 164, 636]);
      if (i > 0) expect(row6[i - 1]).toEqual([c.x - 310, 164, 636]);
      // The row's place stays empty while its card is up, and focus is in the card
      await expect(page.locator(row)).toHaveCSS('visibility', 'hidden');
      await expect(page.locator(`${active} button`)).toBeFocused();
      // The page behind takes no taps or focus
      expect(await page.locator('[data-page]').locator('..').evaluate((el) => (el as HTMLElement).inert)).toBe(true);
      // And it goes back into its own row
      await page.keyboard.press('Escape');
      await expect(page.locator(dialog)).toHaveCount(0, { timeout: 3000 });
      await expect(page.locator(row)).toHaveCSS('visibility', 'visible');
      await expect(page.locator(row)).toBeFocused();
      expect(await rect(page, row)).toEqual(c.row);
    });
  });

  test('grows out of the row: the window starts on the row and comes in to the card', async ({ page }) => {
    // Read the window every frame from the tap
    await page.evaluate(() => {
      const w = window as unknown as { clips: string[] };
      w.clips = [];
      const tick = () => {
        const el = document.querySelector('[data-surface]');
        if (el) w.clips.push(getComputedStyle(el).clipPath);
        if (w.clips.length < 60) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.locator('[data-page] [data-benefit="meal-upgrade"]').click();
    await settled(page);
    // inset(top right bottom left), the browser leaving out what repeats
    const insets = (await page.evaluate(() => (window as unknown as { clips: string[] }).clips)).map((c) => {
      const v = c.match(/inset\(([^)]*)\)/)![1].split(' round')[0].split(' ').map(parseFloat);
      return { right: v[1] ?? v[0], bottom: v[2] ?? v[0] };
    });
    // It starts on the row (its whole width, 64 tall: 628 of the 692 cut off), its sides come in to the card's 17
    expect(insets[0]).toEqual({ right: 0, bottom: 628 });
    expect(insets.some((i) => i.right > 0 && i.right < 17 && i.bottom > 120 && i.bottom < 628)).toBe(true);
    await expect(page.locator('[data-surface]')).toHaveCSS('clip-path', 'inset(0px 17px 120px round 24px)');
    // Landed, the carousel's own card shows and the surface has gone
    await expect(page.locator('[data-surface]').locator('..')).toHaveCSS('visibility', 'hidden');
    await expect(page.locator(active)).toBeVisible();
  });

  test('Figma’s white scrim and its 4 px blur come up once the card has landed (Vineel, 2026-12-04), and go as it closes', async ({ page }) => {
    await page.locator(row).click();
    const blur = page.locator('[class*="_blur_"]');
    await settled(page);
    await expect(page.locator('[class*="_scrim_"]')).toHaveCSS('background-color', 'rgba(255, 255, 255, 0.5)');
    await expect(blur).toHaveCSS('backdrop-filter', 'blur(4px)');
    await expect(blur).toHaveCSS('opacity', '1');
    await page.keyboard.press('Escape');
    await expect(page.locator(dialog)).toHaveCount(0, { timeout: 3000 });
    await expect(blur).toHaveCount(0);
  });

  test('a swipe brings the next card into focus, the two trading height as the row moves', async ({ page }) => {
    await page.locator('[data-page] [data-benefit="flight-addon"]').click();
    await settled(page);
    // Held half way to the next card: Flight 50 down from 572, Meal 50 up from 472
    await swipe(page, [250, 400], -155, 10, false);
    await page.waitForTimeout(100);
    const mid = await cards(page);
    const height = (c: number[]) => c[2] - c[1];
    expect(height(mid[1])).toBeGreaterThan(472);
    expect(height(mid[1])).toBeLessThan(572);
    expect(height(mid[1]) + height(mid[2])).toBeCloseTo(572 + 472, 0);
    // Both keep the row's centre line
    expect((mid[1][1] + mid[1][2]) / 2).toBeCloseTo(400, 0);
    expect((mid[2][1] + mid[2][2]) / 2).toBeCloseTo(400, 0);
    await page.mouse.up();
    await settled(page);
    await expect(page.locator(active)).toHaveAttribute('data-slot', '2');
    expect(await rect(page, active)).toEqual([33, 114, 294, 572]);
    await expect(page.getByRole('dialog')).toHaveAccessibleName('Relish free meals at participating hotels');
    await expect(page.locator(`${active} button`)).toBeFocused();
    // Its row now stays empty, and the first card's shows again
    await expect(page.locator('[data-page] [data-benefit="meal-upgrade"]')).toHaveCSS('visibility', 'hidden');
    await expect(page.locator('[data-page] [data-benefit="flight-addon"]')).toHaveCSS('visibility', 'visible');
  });

  test('a short, slow drag springs back; a quick flick goes on one card', async ({ page }) => {
    await page.locator('[data-page] [data-benefit="flight-addon"]').click();
    await settled(page);
    await swipe(page, [250, 400], -40, 20);
    await settled(page);
    await expect(page.locator(active)).toHaveAttribute('data-slot', '1');
    expect(await rect(page, active)).toEqual([33, 114, 294, 572]);
    await swipe(page, [250, 400], 60, 3);
    await settled(page);
    await expect(page.locator(active)).toHaveAttribute('data-slot', '0');
    expect(await rect(page, active)).toEqual([16, 114, 294, 572]);
  });

  test('the arrow keys step through the cards, the last one against the right margin (Figma frame 6)', async ({ page }) => {
    await page.locator(row).click();
    await settled(page);
    for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight');
    await settled(page);
    await expect(page.locator(active)).toHaveAttribute('data-slot', '7');
    const all = await cards(page);
    expect(all.map((c) => c[0])).toEqual([-2120, -1810, -1500, -1190, -880, -570, -260, 50]);
    expect(all[7]).toEqual([50, 114, 686]);
    await page.keyboard.press('ArrowLeft');
    await settled(page);
    await expect(page.locator(active)).toHaveAttribute('data-slot', '6');
    expect(await rect(page, active)).toEqual([33, 114, 294, 572]);
  });

  test('a tap on a side card brings it into focus', async ({ page }) => {
    await page.locator(row).click();
    await settled(page);
    await page.mouse.click(352, 400);
    await settled(page);
    await expect(page.locator(active)).toHaveAttribute('data-slot', '1');
    expect(await rect(page, active)).toEqual([33, 114, 294, 572]);
  });

  for (const how of ['Okay, Got It', 'scrim', 'Escape'] as const) {
    test(`${how} shrinks it back into the row and gives the row its focus back`, async ({ page }) => {
      await page.locator(row).click();
      await settled(page);
      if (how === 'Escape') await page.keyboard.press('Escape');
      else if (how === 'scrim') await page.mouse.click(180, 760);
      else await page.getByRole('button', { name: how }).click();
      await expect(page.locator(dialog)).toHaveCount(0, { timeout: 3000 });
      await expect(page.locator(row)).toHaveCSS('visibility', 'visible');
      await expect(page.locator(row)).toBeFocused();
      expect(await rect(page, row)).toEqual([16, 162, 328, 64]);
    });
  }

  test('it shrinks back into the row of the card in focus', async ({ page }) => {
    await page.locator(row).click();
    await settled(page);
    await page.keyboard.press('ArrowRight');
    await settled(page);
    await page.keyboard.press('Escape');
    // On its way back, the surface heads for Flight's row
    await page.waitForTimeout(60);
    expect(await page.locator('[data-surface]').locator('..').evaluate((el) => getComputedStyle(el).visibility)).toBe('visible');
    await expect(page.locator(dialog)).toHaveCount(0, { timeout: 3000 });
    await expect(page.locator('[data-page] [data-benefit="flight-addon"]')).toBeFocused();
  });

  test('a card whose row is behind a closed View more benefits fades where it is, and focus goes back to the row tapped', async ({ page }) => {
    await page.locator(row).click();
    await settled(page);
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    await settled(page);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(60);
    // No shrinking into a row: the surface stays hidden
    expect(await page.locator('[data-surface]').locator('..').evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden');
    await expect(page.locator(dialog)).toHaveCount(0, { timeout: 3000 });
    await expect(page.locator(row)).toBeFocused();
  });

  test('a tap on the scrim while it opens turns it straight round', async ({ page }) => {
    await page.locator(row).click();
    await page.waitForTimeout(100);
    await page.mouse.click(180, 760);
    await expect(page.locator(dialog)).toHaveCount(0, { timeout: 3000 });
    await expect(page.locator(row)).toBeFocused();
  });

  test('pulled down, it closes; a short pull springs back', async ({ page }) => {
    await page.locator(row).click();
    await settled(page);
    const pull = async (dy: number) => {
      await page.mouse.move(160, 300);
      await page.mouse.down();
      for (let i = 1; i <= 10; i++) await page.mouse.move(160, 300 + (dy * i) / 10);
      await page.mouse.up();
    };
    await pull(40);
    await settled(page);
    expect(await rect(page, active)).toEqual([16, 114, 294, 572]);
    await pull(160);
    await expect(page.locator(dialog)).toHaveCount(0, { timeout: 3000 });
    await expect(page.locator(row)).toHaveCSS('visibility', 'visible');
  });

  test('a short pull caught as it springs back, then swiped on, leaves nothing pulled behind', async ({ page }) => {
    await page.locator(row).click();
    await settled(page);
    await page.mouse.move(160, 300);
    await page.mouse.down();
    for (let i = 1; i <= 6; i++) await page.mouse.move(160, 300 + i * 7);
    await page.mouse.up();
    // Straight away, while it springs back: a swipe on to the next card
    await swipe(page, [250, 400], -170, 6);
    await settled(page);
    await expect(page.locator(active)).toHaveAttribute('data-slot', '1');
    expect(await rect(page, active)).toEqual([33, 114, 294, 572]);
    // F&B is a plain side card again, and the scrim is back at full strength
    expect((await cards(page))[0]).toEqual([-277, 164, 636]);
    await expect(page.locator('[data-slot="0"] > *').first()).toHaveCSS('transform', 'none');
    await expect(page.locator('[data-slot="0"] > *').first()).toHaveCSS('opacity', '1');
    await expect(page.locator('[class*="_scrim_"]')).toHaveCSS('opacity', '1');
  });

  test('a tap on the card itself leaves it open', async ({ page }) => {
    await page.locator(row).click();
    await settled(page);
    await page.mouse.click(160, 300);
    await page.waitForTimeout(500);
    await expect(page.locator(dialog)).toHaveCount(1);
    expect(await rect(page, active)).toEqual([16, 114, 294, 572]);
  });
});

test.describe('benefit details carousel at 440', () => {
  test.use({ viewport: { width: 440, height: 956 } });

  test('grows with the page (122%), the card in focus centred', async ({ page }) => {
    await open(page);
    await toList(page);
    await page.locator('[data-page] [data-benefit="meal-upgrade"]').click();
    await settled(page);
    const [x, y, w, h] = await rect(page, active);
    expect(x).toBeCloseTo(33 * 1.2222, 0);
    expect(w).toBeCloseTo(294 * 1.2222, 0);
    expect(h).toBeCloseTo(572 * 1.2222, 0);
    expect(y + h / 2).toBeCloseTo(956 / 2, 0);
  });
});

test.describe('benefit details carousel, reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('fades in where it rests, with the row left in place', async ({ page }) => {
    await open(page);
    await toList(page);
    await page.locator(row).click();
    // From the first frame it is where it rests: only its opacity changes
    expect(await rect(page, active)).toEqual([16, 114, 294, 572]);
    await expect(page.locator(dialog)).toHaveCSS('opacity', '1', { timeout: 2000 });
    await expect(page.locator(row)).toHaveCSS('visibility', 'visible');
    // Every card stays laid out, and the arrow keys jump straight to the next, the ones beside it short
    await page.waitForTimeout(300);
    await expect(page.locator('[data-slot]')).toHaveCount(8);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator(active)).toHaveAttribute('data-slot', '1');
    expect(await rect(page, active)).toEqual([33, 114, 294, 572]);
    await expect(page.locator('[data-slot]')).toHaveCount(8);
    const all = await cards(page);
    expect(all[0]).toEqual([-277, 164, 636]);
    expect(all[2]).toEqual([343, 164, 636]);
    await page.keyboard.press('Escape');
    await expect(page.locator(dialog)).toHaveCount(0, { timeout: 2000 });
  });
});

// Light mode's Liquid sheen holds still while a card is open (under the scrim) and moves again once it has closed, as
// the satin did. A tall screen keeps the sheen in view with the list, so it isn't simply paused for being off screen.
test.describe('benefit details carousel over the Liquid sheen', () => {
  test.use({ viewport: { width: 360, height: 1400 } });

  test('the sheen holds still under the open card and moves again once it has closed', async ({ page }) => {
    await open(page, '/?bars=show&theme=light');
    const section = page.locator('section[aria-labelledby="benefits-title"]');
    await expect(section).toHaveCSS('transform', 'none', { timeout: 10_000 });
    const sheen = page.locator('[data-backdrop="sheen"]');
    const frame = () => sheen.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
    await page.locator(row).click();
    await settled(page);
    const a = await frame();
    await page.waitForTimeout(600);
    expect(await frame()).toBe(a);
    await page.keyboard.press('Escape');
    await expect(page.locator(dialog)).toHaveCount(0, { timeout: 3000 });
    const b = await frame();
    await page.waitForTimeout(600);
    expect(await frame()).not.toBe(b);
  });
});
