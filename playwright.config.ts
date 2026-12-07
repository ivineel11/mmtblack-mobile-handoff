import { defineConfig, devices } from '@playwright/test';

/**
 * Screenshot and behaviour tests for the mobile landing, run against a production build made
 * the way a live site would be (VITE_DIALS=0, VITE_LOADING=page), served on its own port.
 *
 * The phone sizes are plain Chromium windows (a window under 600 px wide shows the page full
 * screen, as a phone does). Reference screenshots live in e2e/__screenshots__ and are made on
 * GitHub's runner: text is drawn slightly differently on a Mac or in a cloud container, so on
 * a Mac the screenshot comparisons are skipped and only the position and behaviour checks run.
 */
const PORT = 4182;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFileName}/{arg}{ext}',
  expect: {
    toHaveScreenshot: {
      // Strict: a one-letter copy change or a slightly different colour fails
      threshold: 0.02,
      maxDiffPixels: 0,
      animations: 'disabled',
      caret: 'hide',
    },
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    ...devices['Desktop Chrome'],
    viewport: { width: 360, height: 800 },
    deviceScaleFactor: 1,
    // Lay text out as phones do. iOS and Android place glyphs at fractional positions; a Linux
    // machine's own font settings can hint them to whole pixels instead (GitHub's runner does),
    // which at the 440 zoom made "(on bookings of ₹1,25,000 & more)" in Compare wrap to a
    // third line. Pinning it keeps the layout tests about the page, not the machine.
    launchOptions: { args: ['--font-render-hinting=none'] },
  },
  projects: [{ name: 'chromium' }],
  webServer: {
    command: `vite build --outDir dist-e2e --emptyOutDir && vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    // Always a fresh build, so a test never runs against an old one
    reuseExistingServer: false,
    timeout: 120_000,
    env: { VITE_DIALS: '0', VITE_LOADING: 'page' },
  },
});
