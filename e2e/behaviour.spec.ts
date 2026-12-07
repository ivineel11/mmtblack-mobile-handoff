import { expect, test } from '@playwright/test';
import { open, scrollTo } from './helpers';

test.describe('live site build', () => {
  test('never shows the DialKit panel or timeline (VITE_DIALS=0)', async ({ page }) => {
    await open(page);
    await page.waitForTimeout(500);
    await expect(page.locator('.dialkit-root, .dialkit-panel, .dialkit-timeline-dock')).toHaveCount(0);
  });
});

test.describe('screen', () => {
  test('a phone shows the page full screen', async ({ page }) => {
    await open(page);
    const screen = await page.locator('[data-page]').locator('../..').boundingBox();
    expect(screen).toEqual({ x: 0, y: 0, width: 360, height: 800 });
  });

  // iOS 26 Safari fills the status bar with the colour of a fixed or sticky element under the top edge
  // (sampled at the centre, 4 px in). With none there, the satin shows behind the clock (Home Screen app).
  test('nothing fixed or sticky sits under the status bar at the top of the page', async ({ page }) => {
    await open(page, '/');
    const pinned = await page.evaluate(() => {
      const found: string[] = [];
      for (const y of [1, 4, 8]) {
        for (let el = document.elementFromPoint(window.innerWidth / 2, y); el; el = el.parentElement) {
          const pos = getComputedStyle(el).position;
          if (pos === 'fixed' || pos === 'sticky') found.push(`${el.tagName}.${el.className} (${pos})`);
        }
      }
      return found;
    });
    expect(pinned).toEqual([]);
  });

  test('a computer shows it in a 360 x 800 preview phone', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1000 });
    await open(page, '/');
    const size = await page.locator('[data-page]').locator('../..').evaluate((el) => [el.offsetWidth, el.offsetHeight]);
    expect(size).toEqual([360, 800]);
  });
});

/** Elements still faded, raised or blurred by a motion style (all five sections are in the intro's cascade) */
const unsettled = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const off: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('main *')) {
      if (!el.style.opacity && !el.style.transform && !el.style.filter) continue;
      if (!el.checkVisibility({ visibilityProperty: true })) continue;
      const cs = getComputedStyle(el);
      const flat = cs.transform === 'none' || cs.transform === 'matrix(1, 0, 0, 1, 0, 0)';
      if (Number(cs.opacity) < 1 || !flat || (cs.filter !== 'none' && cs.filter !== '')) off.push(`${el.tagName}.${el.className}: ${cs.opacity} ${cs.transform} ${cs.filter}`);
    }
    return off;
  });

test.describe('intro', () => {
  test('ends with everything in place: no element left faded, raised or blurred', async ({ page }) => {
    await open(page);
    // The whole intro is about 8 s (the skeleton until about 5.1 s, then the page); check until it has settled
    await expect.poll(() => unsettled(page), { timeout: 12_000, intervals: [500] }).toEqual([]);
  });

  // The skeleton (Vineel, 2026-12-06): it replaced the gem loader and its flight
  test('shows the skeleton over the backdrop while loading, bones cascading in, the page not yet in', async ({ page }) => {
    await page.goto('/?bars=show');
    const bones = page.locator('[data-skeleton] > span');
    const layer = page.locator('[data-backdrop-layer]');
    // The live build holds the skeleton for the Load time (two 2.5 s passes, the second ending quicker); the backdrop fades in behind it in its first 0.8 s
    await expect.poll(() => bones.count(), { timeout: 5000 }).toBeGreaterThan(15);
    await expect(bones.first()).toHaveCSS('opacity', '1', { timeout: 3000 });
    await expect.poll(() => layer.evaluate((el) => Number(getComputedStyle(el).opacity)), { timeout: 2000 }).toBeGreaterThan(0.99);
    await expect(page.locator('[data-skeleton]')).toHaveCSS('visibility', 'visible');
    // The gem doesn't fly in: it is still out, waiting for its turn in the brand's cascade
    await expect(page.locator('[data-brand-gem]')).toHaveCSS('opacity', '0');
    await expect(page.locator('[data-flying-gem], [data-loader]')).toHaveCount(0);
  });

  test("draws each bone where its content lands: the gem's box, a bar per line of text", async ({ page }) => {
    await open(page, '/?bars=show');
    const boxes = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[data-skeleton] > span')].map((b) => [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight].map(Math.round)),
    );
    // The gem (Figma 3003:34009: 56 at 152, 60), then the name's line (Vineel Thota, 26 tall at 128): a 14 px bar on it
    expect(boxes[0]).toEqual([152, 60, 56, 56]);
    expect(boxes[1][1]).toBe(134);
    expect(boxes[1][3]).toBe(14);
    // Nothing below the first screen
    for (const [, y] of boxes) expect(y).toBeLessThan(800);
  });

  test('brings the gem in with the brand and the skeleton goes as the page comes in', async ({ page }) => {
    await open(page);
    await expect(page.locator('[data-brand-gem]')).toHaveCSS('opacity', '1', { timeout: 12_000 });
    await expect(page.locator('[data-skeleton]')).toHaveCSS('visibility', 'hidden', { timeout: 5000 });
  });

  // The light beam logo (Vineel, 2026-12-07): the skeleton's logo, its loop playing over its still
  test('the logo is the light beam, its loop playing over its still', async ({ page }) => {
    await open(page);
    const logo = page.locator('[data-brand-gem]');
    await expect(logo.locator('img')).toHaveAttribute('src', /\/logo-beam@4x\.webp$/);
    await expect(page.locator('[data-bar-title] img')).toHaveAttribute('src', /\/logo-beam@4x\.webp$/);
    const video = logo.locator('video');
    // Chromium plays the WebM (VP9 with alpha); Safari would take the HEVC listed first
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentSrc), { timeout: 5000 }).toMatch(/\/logo-beam\.webm$/);
    const at = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 3000 }).toBeGreaterThan(at);
    expect(await video.evaluate((v: HTMLVideoElement) => [v.muted, v.loop, v.paused])).toEqual([true, true, false]);
    // Once the logo has risen into place, it sits exactly over the still: Figma's 56 at 152, 60
    const box = () =>
      video.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height].map(Math.round);
      });
    await expect.poll(box, { timeout: 12_000 }).toEqual([152, 60, 56, 56]);
  });

  // Vineel's tuning (2026-11-29): the picture sits still at its right edge (Drift off). The drift is still there behind
  // the Backdrop · Drift dial, which the live build can't switch on, so this checks the default.
  test('dark mode: the golden arc sits still at its right edge (Backdrop · Dark: Gradient, Drift off)', async ({ page }) => {
    await open(page, '/?bars=show&theme=dark');
    const backdrop = page.locator('[data-backdrop="gradient"]');
    await expect(backdrop).toHaveCount(1);
    const state = () =>
      backdrop.evaluate((el) => ({
        running: el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length,
        at: getComputedStyle(el.firstElementChild!).translate,
        position: getComputedStyle(el.querySelector('[class*="image"]')!).backgroundPosition,
      }));
    const a = await state();
    await page.waitForTimeout(1000);
    const b = await state();
    expect(a.running).toBe(0);
    expect(b.at).toBe(a.at);
    expect(a.position).toBe('100% 0%');
  });

  test('light mode: the Liquid sheen moves (Backdrop · Light: Liquid sheen, the default)', async ({ page }) => {
    await open(page, '/?bars=show&theme=light');
    await expect(page.locator('[data-backdrop="sheen"]')).toHaveCount(1);
    const clip = { x: 0, y: 140, width: 360, height: 80 }; // beside the name, above the card
    const a = await page.screenshot({ clip });
    await page.waitForTimeout(1000);
    const b = await page.screenshot({ clip });
    expect(a.equals(b)).toBe(false);
  });

  // Vineel (2026-11-30): inside Spend details, Completed Spends and Completed Bookings roll up while their bars fill;
  // the headline amount stays still
  test('Completed Spends and Completed Bookings roll up as their bars fill; the headline amount stays still', async ({ page }) => {
    await page.goto('/?bars=show');
    await expect(page.locator('#progress-headline [data-mode]')).toHaveCount(0);
    // Mid-way: the spends rail part filled while its digits roll
    await page.waitForFunction(() => {
      const fill = document.querySelector('[aria-label="Completed spends"] > *') as HTMLElement | null;
      const number = fill?.parentElement?.previousElementSibling?.querySelector('[data-mode="roll"]');
      if (!fill || !number) return false;
      const x = new DOMMatrix(getComputedStyle(fill).transform).m41;
      return x < -2 && x > -fill.offsetWidth + 2;
    }, null, { timeout: 15_000, polling: 'raf' });
    // Then the booking segments fill one after another: the first full while the third is still empty
    await page.waitForFunction(() => {
      const fills = [...document.querySelectorAll('[aria-label="Completed bookings"] > * > *')] as HTMLElement[];
      if (fills.length !== 3) return false;
      const x = fills.map((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
      return Math.abs(x[0]) < 0.5 && x[2] < -fills[2].offsetWidth + 1;
    }, null, { timeout: 5000, polling: 'raf' });
    // And all land: bars full to the real values, numbers as plain text
    await expect.poll(() => unsettled(page), { timeout: 12_000, intervals: [500] }).toEqual([]);
    const shown = (meter: string) => page.locator(`[aria-label="${meter}"]`).locator('xpath=preceding-sibling::p').locator('[data-mode="count"] [data-count]');
    await expect(shown('Completed spends')).toHaveText('₹93,696');
    await expect(shown('Completed bookings')).toHaveText('3');
  });

  test('sections below the first screen have entered with the cascade, before any scroll', async ({ page }) => {
    await open(page);
    await expect.poll(() => unsettled(page), { timeout: 12_000, intervals: [500] }).toEqual([]);
    await scrollTo(page, 2400);
    // Already in place: nothing waits for the scroll
    await expect(page.locator('section[aria-labelledby="compare-title"]')).toHaveCSS('opacity', '1', { timeout: 100 });
  });
});


// The gem spin, the loader before the skeleton (live until 2026-12-06), still in the build with the Gold or Platinum gem:
// ?logo=gold or ?logo=platinum (or Playback · Logo). The gem turns over the page while it loads, then flies up and lands
// on the brand gem.
test.describe('gem spin loader', () => {
  test('the backdrop is in behind the gem while it turns, before the flight, with no skeleton', async ({ page }) => {
    await page.goto('/?bars=show&logo=gold');
    const loader = page.locator('[data-loader] > div');
    const layer = page.locator('[data-backdrop-layer]');
    // The loader is up (the live build holds it for the Load time) and the backdrop fades in behind it in its first 0.8 s
    await expect(loader).toHaveCSS('opacity', '1', { timeout: 5000 });
    // (fully in: the timeline's eased value stops a hair short of 1 while the gem turns)
    await expect.poll(() => layer.evaluate((el) => Number(getComputedStyle(el).opacity)), { timeout: 2000 }).toBeGreaterThan(0.99);
    await expect(loader).toHaveCSS('opacity', '1'); // still turning: the gem hasn't flown yet
    await expect(page.locator('[data-skeleton]')).toHaveCount(0);
  });

  test('lands the gem on the brand gem and hides the loader', async ({ page }) => {
    await open(page, '/?bars=show&logo=gold');
    await expect(page.locator('[data-brand-gem]')).toHaveCSS('opacity', '1', { timeout: 12_000 });
    // The loader's turning gem and the flying copy are both gone
    await expect(page.locator('[data-loader] > div')).toHaveCSS('opacity', '0');
    await expect(page.locator('[data-flying-gem]')).toHaveCSS('opacity', '0');
    // Where Figma puts the brand gem, as with the skeleton
    const box = await page.locator('[data-brand-gem]').evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [r.x, r.y, r.width, r.height].map(Math.round);
    });
    expect(box).toEqual([152, 60, 56, 56]);
  });

  test('ends with everything in place: no element left faded, raised or blurred', async ({ page }) => {
    await open(page, '/?bars=show&logo=gold');
    await expect.poll(() => unsettled(page), { timeout: 12_000, intervals: [500] }).toEqual([]);
  });

  for (const [logo, gem] of [['gold', /\/gem-mobile@4x\.webp$/], ['platinum', /\/gem-mobile-white@4x\.webp$/]] as const) {
    test(`?logo=${logo}: the ${logo === 'gold' ? 'cream' : 'white'} gem, in the brand and the app bar, with no beam`, async ({ page }) => {
      await open(page, `/?bars=show&logo=${logo}`);
      await expect(page.locator('[data-brand-gem] img')).toHaveAttribute('src', gem);
      await expect(page.locator('[data-bar-title] img')).toHaveAttribute('src', gem);
      await expect(page.locator('[data-brand-gem] video')).toHaveCount(0);
    });
  }

  test('the older ?loader=gem link still opens the gem spin', async ({ page }) => {
    await page.goto('/?bars=show&loader=gem');
    await expect(page.locator('[data-loader] > div')).toHaveCSS('opacity', '1', { timeout: 5000 });
    await expect(page.locator('[data-skeleton]')).toHaveCount(0);
  });
});
test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the light beam logo stays on its still, with no loop', async ({ page }) => {
    await open(page);
    await expect(page.locator('[data-brand-gem] img')).toHaveAttribute('src', /\/logo-beam@4x\.webp$/);
    await expect(page.locator('[data-brand-gem] video')).toHaveCount(0);
  });

  for (const [theme, backdrop] of [['light', 'sheen'], ['dark', 'gradient']]) {
    test(`shows the settled page at once, with the ${backdrop} backdrop still (${theme} mode)`, async ({ page }) => {
      await open(page, `/?bars=show&theme=${theme}`);
      await expect(page.locator(`[data-backdrop="${backdrop}"]`)).toHaveCount(1);
      expect(await unsettled(page)).toEqual([]);
      // No skeleton: the page is simply there
      await expect(page.locator('[data-skeleton]')).toHaveCSS('visibility', 'hidden');
      const clip = { x: 0, y: 140, width: 360, height: 80 };
      const a = await page.screenshot({ clip });
      await page.waitForTimeout(1000);
      const b = await page.screenshot({ clip });
      expect(a.equals(b)).toBe(true);
    });
  }
});
