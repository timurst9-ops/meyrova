import { defineConfig } from "@playwright/test"

/**
 * End-to-end tests. Pages in one context = tabs of one browser profile;
 * separate contexts = separate browser profiles. Every test fails on any
 * JavaScript, React, hydration or IndexedDB error (see e2e/helpers.ts).
 *
 * - `npm run test:e2e`       → dev server (http://localhost:3000)
 * - `npm run test:e2e:prod`  → production build (playwright.prod.config.ts)
 *
 * Uses the locally installed Microsoft Edge (no browser download needed);
 * set PW_CHANNEL=chromium after `npx playwright install chromium` elsewhere.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    channel: process.env.PW_CHANNEL ?? "msedge",
    locale: "ru-RU",
    viewport: { width: 1280, height: 900 },
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
