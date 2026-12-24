import { defineConfig } from "vitest/config"
import { preview } from "@vitest/browser-preview"

// Opens the same tests in your own default browser; the page shows the results.
export default defineConfig({
  test: {
    include: ["test/**/*.test.js"],
    browser: { enabled: true, provider: preview(), instances: [{ browser: "chrome" }] },
  },
})
