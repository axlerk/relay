import { defineConfig, devices } from '@playwright/test';

const PORT = 4310;
/** Set E2E_BASE_URL to test a server that is already running, e.g. the Worker preview. */
const external = process.env.E2E_BASE_URL;

/** End-to-end runs use the production build: what ships is what is tested. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL: external ?? `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 } }, testMatch: /layout\.spec\.ts/ },
  ],
  webServer: external
    ? undefined
    : {
        command: `npm run build && npm run start -- --port ${PORT}`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: !process.env.CI,
        // A production build refuses to run without one; this value is for tests only.
        env: { SESSION_SECRET: 'relay-e2e-only' },
        timeout: 180_000,
      },
});
