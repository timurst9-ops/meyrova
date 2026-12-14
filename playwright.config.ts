import { defineConfig } from "@playwright/test"

/**
 * Multi-tab tests for the Demo Workspace. Pages in one context = tabs of one
 * browser profile; separate contexts = separate browser profiles.
 * Uses the locally installed Microsoft Edge (no browser download needed);
 * set PW_CHANNEL=chromium after `npx playwright install chromium` elsewhere.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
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
