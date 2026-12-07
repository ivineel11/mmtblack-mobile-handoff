import { expect, test, type Page } from '@playwright/test';
import { open, revealAll, scrollTo } from './helpers';

// The settled page compared with approved reference images. Reduced motion holds the backdrop
// on its first frame (the Figma still) and skips the intro, so every run draws the same
// pixels. The images are made on GitHub's runner ("Mobile landing tests" workflow); a Mac or
// a cloud container draws text slightly differently, so they are only compared on GitHub.
test.skip(!process.env.CI, 'Reference images are made and compared on GitHub’s runner');

// The floating button's arrow loops on its own frame clock, softly fading with reduced motion, so Playwright can't
// catch two identical shots of it. It is masked; its motion has its own tests (arrow.test.ts, floating-button.spec.ts).
const arrow = (page: Page) => ({ mask: [page.locator('[data-floating-button] svg')] });

test.describe('360 (Figma)', () => {
  test.use({ reducedMotion: 'reduce' });

  test.beforeEach(async ({ page }) => {
    await open(page);
    await revealAll(page);
  });

  test('first screen', async ({ page }) => {
    await expect(page).toHaveScreenshot('360-first-screen.png', arrow(page));
  });

  test('scrolled: app bar filled with the title (Figma 3003:34451)', async ({ page }) => {
    await scrollTo(page, 110);
    await expect(page).toHaveScreenshot('360-scrolled.png');
  });

  test('About and the tier cards', async ({ page }) => {
    await scrollTo(page, 1150);
    await expect(page).toHaveScreenshot('360-about.png');
  });

  test('Compare pinned mid-scroll', async ({ page }) => {
    await scrollTo(page, 2100);
    await expect(page).toHaveScreenshot('360-compare-pinned.png');
  });

  test('end of the page', async ({ page }) => {
    await scrollTo(page, 'end');
    await expect(page).toHaveScreenshot('360-page-end.png');
  });
});

test.describe('440 (122%)', () => {
  test.use({ viewport: { width: 440, height: 956 }, reducedMotion: 'reduce' });

  test('first screen', async ({ page }) => {
    await open(page);
    await expect(page).toHaveScreenshot('440-first-screen.png', arrow(page));
  });
});
