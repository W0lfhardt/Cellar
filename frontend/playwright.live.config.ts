import { defineConfig } from "@playwright/test";

/** Only run against an isolated, disposable Docker Compose environment. */
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/live.spec.ts",
  use: { baseURL: "http://127.0.0.1:8080", browserName: "chromium" },
  reporter: "list",
  timeout: 60000,
});
