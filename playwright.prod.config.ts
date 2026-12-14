import { defineConfig } from "@playwright/test"
import base from "./playwright.config"

/** Same tests against the production build (`next build` + `next start`). */
export default defineConfig({
  ...base,
  use: { ...base.use, baseURL: "http://localhost:3100" },
  webServer: {
    command: "npm run build && npx next start -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 300_000,
  },
})
