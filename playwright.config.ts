import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const E2E_DATABASE_URL = "file:./prisma/e2e.db";
const E2E_URL = `http://localhost:${PORT}`;
const E2E_ADMIN_PASSWORD = "e2e-admin-lozinka";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: E2E_URL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Separate SQLite database for E2E runs; never touches prisma/dev.db.
    command: `npm run db:deploy && npm run db:seed && npm run dev -- --port ${PORT}`,
    url: E2E_URL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL: E2E_DATABASE_URL,
      ADMIN_EMAIL: "admin@koji-auto.local",
      ADMIN_PASSWORD: E2E_ADMIN_PASSWORD,
      ADMIN_SESSION_SECRET: "e2e-session-tajna",
      APP_URL: E2E_URL,
      CRON_SECRET: "e2e-cron-tajna",
    },
  },
});
