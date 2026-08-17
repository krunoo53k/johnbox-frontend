import { defineConfig, devices } from '@playwright/test';

const BACKEND_PROJECT = process.env.BACKEND_PROJECT ?? '../johnbox-backend/src/JohnCube.Api/JohnCube.Api.csproj';
const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:5295';
const PLAYWRIGHT_BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:4200';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI
    ? [['junit'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: PLAYWRIGHT_BASE_URL,
    headless: true,
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: `dotnet run --project ${BACKEND_PROJECT} --urls ${BACKEND_URL}`,
      url: `${BACKEND_URL}/healthz`,
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: 'npm run ng -- serve -c e2e',
      url: PLAYWRIGHT_BASE_URL,
      timeout: 180_000,
      reuseExistingServer: !process.env.CI,
      env: {
        ...process.env,
      },
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
