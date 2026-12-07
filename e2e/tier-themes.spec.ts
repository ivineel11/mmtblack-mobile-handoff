import { expect, test, type Page } from '@playwright/test';
import { open, sel } from './helpers';

// Tier themes (2026-11-30, for review; src/tier.ts): ?tier=gold|platinum-grey|platinum-grainy puts the tier's wash (or picture) at the
// top of the page and recolours the accents, in light and dark. Without it the page is the live look, unchanged.
const screenColour = (page: Page) => page.locator('[data-page]').locator('../..').evaluate((el) => getComputedStyle(el).backgroundColor);
const themeColour = (page: Page) => page.evaluate(() => document.querySelector('meta[name="theme-color"]')!.getAttribute('content'));

const LIGHT_PAGE = 'rgb(247, 246, 243)';
const DARK_PAGE = 'rgb(14, 13, 11)';
const PLATINUM_LIGHT_PAGE = 'rgb(245, 246, 248)';
const PLATINUM_DARK_PAGE = 'rgb(12, 13, 15)';
const BEAM = /\/logo-beam@4x\.webp$/;

const CASES = [
  { tier: 'gold', theme: 'light', page: LIGHT_PAGE, edge: '#fbe2b5', tierInk: 'rgb(108, 74, 12)', link: 'rgb(140, 100, 32)', icon: /\/chev-18-gold\.svg$/ },
  { tier: 'gold', theme: 'dark', page: DARK_PAGE, edge: '#38250e', tierInk: 'rgb(230, 200, 143)', link: 'rgb(217, 183, 122)', icon: /\/chev-18-gold-dark\.svg$/ },
  { tier: 'platinum-grey', theme: 'light', page: PLATINUM_LIGHT_PAGE, edge: '#dfe3e8', tierInk: 'rgb(59, 69, 82)', link: 'rgb(77, 90, 106)', icon: /\/chev-18-gold-platinum\.svg$/ },
  { tier: 'platinum-grey', theme: 'dark', page: PLATINUM_DARK_PAGE, edge: '#252a31', tierInk: 'rgb(213, 219, 227)', link: 'rgb(195, 204, 215)', icon: /\/chev-18-gold-platinum-dark\.svg$/ },
  { tier: 'platinum-grainy', theme: 'light', page: PLATINUM_LIGHT_PAGE, edge: '#d2d7de', tierInk: 'rgb(59, 69, 82)', link: 'rgb(77, 90, 106)', icon: /\/chev-18-gold-platinum\.svg$/, picture: /light-spotlight-2000\.webp/ },
  { tier: 'platinum-grainy', theme: 'dark', page: PLATINUM_DARK_PAGE, edge: '#16191e', tierInk: 'rgb(213, 219, 227)', link: 'rgb(195, 204, 215)', icon: /\/chev-18-gold-platinum-dark\.svg$/, picture: /dark-metallic-band-1600\.webp/ },
] as const;

test.describe('tier themes', () => {
  test('without ?tier= the page is the live look', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await open(page);
    expect(await page.locator('html').getAttribute('data-tier')).toBeNull();
    await expect(page.locator('[data-backdrop="sheen"]')).toHaveCount(1);
    await expect(page.locator('[data-backdrop="tier"]')).toHaveCount(0);
    expect(await screenColour(page)).toBe(LIGHT_PAGE);
    expect(await themeColour(page)).toBe('#fbf5e9');
    await expect(page.locator(`${sel.brandGem} img`)).toHaveAttribute('src', BEAM);
    await expect(page.locator('header p').nth(1)).toHaveCSS('color', 'rgb(0, 0, 0)');
  });

  for (const c of CASES) {
    test(`?tier=${c.tier} in ${c.theme} mode: the wash meets the page, the accents follow the tier, the logo stays the light beam`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: c.theme });
      await page.goto(`/?bars=show&tier=${c.tier}`);
      // Set in index.html before the page's script runs, so the live look never flashes
      await expect(page.locator('html')).toHaveAttribute('data-tier', c.tier);
      await open(page, `/?bars=show&tier=${c.tier}`);
      expect(await screenColour(page)).toBe(c.page);
      expect(await themeColour(page)).toBe(c.edge);

      // The wash (or Platinum grainy's picture) takes the backdrop's place and ends in exactly the page colour, at Fade to
      // (the wash's 90% of the frame, the picture's 95%)
      const backdrop = page.locator('[data-backdrop="tier"]');
      await expect(backdrop).toHaveCount(1);
      await expect(page.locator('[data-backdrop="sheen"], [data-backdrop="gradient"], canvas[data-backdrop]')).toHaveCount(0);
      if ('picture' in c) {
        expect(await backdrop.locator('div').first().evaluate((el) => getComputedStyle(el).backgroundImage)).toMatch(c.picture);
        expect(await backdrop.locator('[data-veil]').evaluate((el) => getComputedStyle(el).backgroundImage)).toContain(`${c.page} 95%)`);
      } else {
        expect(await backdrop.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain(`${c.page} 90%)`);
      }

      if (c.theme === 'light') await expect(page.locator('header p').nth(1)).toHaveCSS('color', c.tierInk);
      else {
        // Dark keeps the Gold member's header (Figma 3163:10288, no name) in every tier: MMTBLACK GOLD in its gold
        // gradient (Vineel, 2026-12-04)
        const line = page.locator('header p').first();
        await expect(line).toHaveText('MMTBLACK GOLD');
        await expect(line).toHaveCSS('color', 'rgba(0, 0, 0, 0)');
        expect(await line.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('linear-gradient');
      }
      await expect(page.locator(`${sel.progress} a[href="#spend-details"]`)).toHaveCSS('color', c.link);
      await expect(page.locator(`${sel.progress} a[href="#spend-details"] img`)).toHaveAttribute('src', c.icon);
      // The benefit rows' gold renders are the same in every tier (Vineel, 2026-12-04)
      await expect(page.locator('[data-benefit="flight-addon"] img').first()).toHaveAttribute('src', /\/benefit-flight@4x\.webp$/);
      // The logo is Playback · Logo's, not the tier's (Vineel, 2026-12-07)
      await expect(page.locator(`${sel.brandGem} img`)).toHaveAttribute('src', BEAM);
      await expect(page.locator(`${sel.barTitle} img`)).toHaveAttribute('src', BEAM);
    });
  }
});
