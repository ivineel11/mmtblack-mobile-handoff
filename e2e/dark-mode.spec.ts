import { expect, test, type Page } from '@playwright/test';
import { open, revealAll, scrollTo, sel, toList } from './helpers';

// Dark mode, "Onyx & champagne" (Vineel, 2026-11-29): the page follows the phone's light or dark setting, and
// ?theme=light / ?theme=dark force one. Light stays exactly as it was (the screenshot tests guard it).
const screenColour = (page: Page) => page.locator('[data-page]').locator('../..').evaluate((el) => getComputedStyle(el).backgroundColor);
const themeColour = (page: Page) => page.evaluate(() => document.querySelector('meta[name="theme-color"]')!.getAttribute('content'));

test.describe('dark mode', () => {
  test('a phone in light mode gets the light page', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await open(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await screenColour(page)).toBe('rgb(247, 246, 243)');
    expect(await themeColour(page)).toBe('#fbf5e9');
    await expect(page.locator('[data-app-bar] a[href="#back"] img')).toHaveAttribute('src', /\/back\.svg$/);
  });

  test('a phone in dark mode gets the dark page from the first paint', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/?bars=show');
    // Set in index.html before the page's script runs, so the light page never flashes
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await open(page);
    expect(await screenColour(page)).toBe('rgb(14, 13, 11)');
    expect(await themeColour(page)).toBe('#0e0e0d');
    await expect(page.locator(sel.earningsCard)).toHaveCSS('background-color', 'rgb(26, 24, 21)');
    await expect(page.locator('[data-app-bar] a[href="#back"] img')).toHaveAttribute('src', /\/back-dark\.svg$/);
    await expect(page.locator('.sectionTitle').first()).toHaveCSS('color', 'rgb(239, 233, 224)');
  });

  test('follows the phone when it switches while the page is open', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await open(page);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await screenColour(page)).toBe('rgb(14, 13, 11)');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await screenColour(page)).toBe('rgb(247, 246, 243)');
  });

  test('?theme=light and ?theme=dark override the phone', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await open(page, '/?bars=show&theme=light');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await screenColour(page)).toBe('rgb(247, 246, 243)');
    await page.emulateMedia({ colorScheme: 'light' });
    await open(page, '/?bars=show&theme=dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await screenColour(page)).toBe('rgb(14, 13, 11)');
  });

  test.describe('Figma 3163:10288 (Gold Dark)', () => {
    test.use({ reducedMotion: 'reduce', colorScheme: 'dark' });

    test('titles each section with an eyebrow between two rules, spaced as Figma draws it', async ({ page }) => {
      await open(page);
      await revealAll(page);
      const read = () =>
        page.evaluate(() => {
          const top = document.querySelector('[data-page]')!.getBoundingClientRect().top;
          const y = (s: string, edge: 'top' | 'bottom' = 'top') => document.querySelector(s)!.getBoundingClientRect()[edge] - top;
          const titles = [...document.querySelectorAll<HTMLElement>('.sectionTitle')].map((h) => {
            const label = h.querySelector('.sectionLabel')!.getBoundingClientRect();
            const [l, r] = [...h.querySelectorAll('.sectionRule')].map((e) => e.getBoundingClientRect());
            const cs = getComputedStyle(h);
            return {
              text: h.textContent,
              look: [cs.fontSize, cs.fontWeight, `${Math.round(parseFloat(cs.lineHeight))}px`, cs.letterSpacing, cs.textTransform],
              rules: [l.width, r.width, l.height, label.left - l.right],
            };
          });
          return {
            titles,
            gaps: {
              progressToEarnings: y('#earnings-title') - y('section[aria-labelledby="progress-headline"]', 'bottom'),
              earnings: y('#earnings-title + *') - y('#earnings-title', 'bottom'),
              earningsToBenefits: y('#benefits-title') - y('#earnings-title + *', 'bottom'),
              benefits: y('#benefits-title + *') - y('#benefits-title', 'bottom'),
              benefitsToAbout: y('#about-title') - y('#benefits-title + *', 'bottom'),
              about: y('#about-title + *') - y('#about-title', 'bottom'),
              aboutToCompare: y('#compare-title') - y('#about-title + *', 'bottom'),
              compare: y('#compare-title + *') - y('#compare-title'),
            },
          };
        });
      const { titles, gaps } = await read();
      expect(titles.map((t) => t.text)).toEqual(['Earnings and Savings', 'Membership Benefits', 'About MMTBLACK', 'Compare Tier Benefits']);
      for (const t of titles) {
        // Lato Regular 12/16, 1.5 px tracking, uppercase
        expect(t.look, t.text!).toEqual(['12px', '400', '16px', '1.5px', 'uppercase']);
        // 1 px rules, 8 from the label
        expect(t.rules[2], t.text!).toBe(1);
        expect(Math.abs(t.rules[3] - 8), t.text!).toBeLessThanOrEqual(0.01);
      }
      // Figma's rules: 71, 75, 90.5 and 69.5 each side (Chrome sets the labels up to 0.6 px wider or narrower)
      [71, 75, 90.5, 69.5].forEach((w, i) => {
        expect(Math.abs(titles[i].rules[0] - w), titles[i].text!).toBeLessThanOrEqual(0.6);
        expect(Math.abs(titles[i].rules[1] - w), titles[i].text!).toBeLessThanOrEqual(0.6);
      });
      // 44 between every section (Vineel's Claude Design edit, 2026-12-05; Figma 3163:10288 had 40, 36, 48 and 48), 20 under
      // each title (About 16)
      expect(gaps).toEqual({ progressToEarnings: 44, earnings: 20, earningsToBenefits: 44, benefits: 20, benefitsToAbout: 44, about: 16, aboutToCompare: 44, compare: 36 });
    });

    test('shows the Gold member: no name, MMTBLACK GOLD in gold, the dates in full, Gold as your tier', async ({ page }) => {
      await open(page);
      await revealAll(page);
      const brand = page.locator('header');
      await expect(brand).not.toContainText('Vineel Thota');
      const lines = await brand.locator('p').evaluateAll((ps) =>
        ps.map((p) => {
          const cs = getComputedStyle(p);
          return [p.textContent, cs.fontWeight, cs.fontSize, cs.backgroundImage];
        }),
      );
      expect(lines).toEqual([
        ['MMTBLACK GOLD', '800', '16px', 'linear-gradient(90deg, rgb(197, 131, 20) 0%, rgb(246, 215, 164) 100%)'],
        ['16 Aug 2024 - 16 Aug 2027', '400', '14px', 'none'],
      ]);
      // Figma 3163:10288: the brand 120 tall from y 60, so the progress card at 212
      const [gem, card] = await page.evaluate(() => {
        const top = document.querySelector('[data-page]')!.getBoundingClientRect().top;
        return ['[data-brand-gem]', 'section[aria-labelledby="progress-headline"]'].map((s) => document.querySelector(s)!.getBoundingClientRect().top - top);
      });
      expect([gem, card]).toEqual([60, 212]);
      const head = await page.locator('[role="columnheader"]').evaluateAll((cells) => cells.map((c) => [c.textContent, getComputedStyle(c).backgroundImage !== 'none']));
      expect(head).toEqual([
        ['Benefits', false],
        ['Gold(your tier)', true],
        ['Platinum(next tier)', false],
      ]);
      await scrollTo(page, 200);
      await expect(page.locator(sel.barTitle)).toHaveText('MMTBLACK GOLD');
    });

    test('fills the rails flat gold and draws the smoother golden arc', async ({ page }) => {
      await open(page);
      const rails = await page.evaluate(() =>
        [...document.querySelectorAll('section[aria-labelledby="progress-headline"] [class*="railFill"], section[aria-labelledby="progress-headline"] [class*="segmentFill"]')].map(
          (el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).backgroundImage],
        ),
      );
      expect(rails.length).toBeGreaterThan(1);
      for (const r of rails) expect(r).toEqual(['rgb(197, 150, 71)', 'none']);
      // Figma 3163:10288 keeps the short year in the period chip (light has it in full since 3113:710)
      await expect(page.locator('section[aria-labelledby="progress-headline"] [class*="period"]')).toHaveText('From 16 Aug 26 till today');
      const picture = await page.locator('[data-backdrop="gradient"] [class*="image"]').evaluate((el) => getComputedStyle(el).backgroundImage);
      expect(picture).toContain('dark-golden-arc-smooth-');
    });

    test('Compare pins its eyebrow 28 px under the app bar and the header row 36 under it', async ({ page }) => {
      await open(page);
      await revealAll(page);
      for (const y of [1560, 1900, 2480]) {
        await scrollTo(page, y);
        const pins = await page.evaluate(() => ({
          title: document.getElementById('compare-title')!.getBoundingClientRect().top,
          head: document.querySelector('[role="table"] > [role="row"]')!.getBoundingClientRect().top,
        }));
        expect(pins).toEqual({ title: 124, head: 160 });
      }
    });

    test('draws the Platinum card on its own picture under a graphite tone, the Gold card without a stroke', async ({ page }) => {
      await open(page);
      const [gold, platinum] = await page.evaluate((s) =>
        [...document.querySelectorAll(s)].map((card) => ({
          picture: getComputedStyle(card).backgroundImage,
          stroke: getComputedStyle(card, '::after').boxShadow,
          tone: getComputedStyle(card.querySelector('span')!).backgroundImage,
        })),
      sel.tierCards);
      expect(gold.picture).toContain('tier-gold@3x.webp');
      expect(gold.stroke).toBe('none');
      expect(platinum.picture).toContain('tier-platinum@3x.webp');
      expect(platinum.tone).toBe('linear-gradient(rgb(62, 65, 72) 0%, rgb(44, 46, 51) 55%, rgb(44, 46, 51) 100%)');
      expect(platinum.stroke).toBe('rgba(255, 240, 215, 0.12) 0px 0px 0px 1px inset');
    });
  });

  test('the benefit card opens dark, with the champagne button', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await open(page);
    await toList(page);
    await page.locator('button[data-benefit="flight-addon"]').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const cta = dialog.getByRole('button', { name: 'Okay, Got It' });
    await expect(cta).toHaveCSS('border-color', 'rgb(217, 183, 122)');
    await expect(cta).toHaveCSS('color', 'rgb(217, 183, 122)');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
});
