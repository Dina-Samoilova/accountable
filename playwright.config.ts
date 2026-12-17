import path from "node:path";
import { defineConfig } from "@playwright/test";

const API_PORT = 8001;
const WEB_PORT = 5174;
const E2E_DB = path.resolve("test-results", "e2e.db");

export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results/artifacts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome", // the installed Google Chrome
    timezoneId: "UTC", // matches the sample data, which is dated from the UTC date
    locale: "en-US",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  // Their own servers, ports and database file, so the tests never touch the dev data.
  webServer: [
    {
      command: `uv run uvicorn backend.main:app --port ${API_PORT}`,
      url: `http://localhost:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { ACCOUNTABLE_DB: E2E_DB, ACCOUNTABLE_E2E: "1" },
    },
    {
      command: `npm run dev -w frontend -- --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { ACCOUNTABLE_API_PORT: String(API_PORT) },
    },
  ],
});
