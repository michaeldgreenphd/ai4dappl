import path from "node:path";

import { defineConfig, devices } from "@playwright/test";

/*
 * The end-to-end test runs against both apps with the mock provider. No API
 * key is needed and no live model is called.
 *
 * When an app already answers on its address, the test uses it. Otherwise
 * Playwright starts it. A backend that Playwright starts gets its own
 * database file (var/e2e.db), so the test does not touch the development
 * data. The test also works against a database that already holds data: it
 * uses names that are new on every run.
 */
const backendUrl = process.env.BACKEND_URL ?? "http://localhost:8000";
const frontendUrl = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const backendDir = process.env.BACKEND_DIR ?? path.resolve(__dirname, "../ai4dappl-backend");

export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: frontendUrl, trace: "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "rm -f var/e2e.db && rm -rf var/e2e-exports && make migrate seed serve",
      cwd: backendDir,
      url: `${backendUrl}/api/v1/meta`,
      reuseExistingServer: true,
      timeout: 180_000,
      env: {
        APP_ENV: "test",
        AUTH_MODE: "open",
        DATABASE_URL: "sqlite:///var/e2e.db",
        EXPORT_DIR: "var/e2e-exports",
      },
    },
    {
      command: "npm run dev",
      url: `${frontendUrl}/login`,
      reuseExistingServer: true,
      timeout: 180_000,
      env: { APP_ENV: "test", BACKEND_URL: backendUrl },
    },
  ],
});
