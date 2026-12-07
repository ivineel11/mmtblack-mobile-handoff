import { defineConfig } from 'vitest/config';

// Unit tests: plain logic and data, no browser. The screenshot and behaviour tests are in
// e2e/ and run with Playwright (playwright.config.ts).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Stylesheets read as text (`?raw`): the dark palette's contrast checks (src/theme.test.ts)
    css: { include: [/\.css\?raw$/] },
  },
});
