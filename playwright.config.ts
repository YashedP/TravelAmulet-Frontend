import { defineConfig, devices } from '@playwright/test'

const appPort = process.env.PLAYWRIGHT_APP_PORT ?? '3100'
const appOrigin = `http://127.0.0.1:${appPort}`

// The default gate runs every test on desktop Chromium and the tests tagged
// @phone on the iPhone. PLAYWRIGHT_MATRIX=1 (`bun run test:e2e:matrix`, before
// a release) and visual capture run every test on all four browsers.
const matrix =
  process.env.PLAYWRIGHT_MATRIX === '1' ||
  process.env.PLAYWRIGHT_CAPTURE === '1'

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  // Tests share one `next start` and one content server, and mock the API per
  // page, so they run side by side.
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : '50%',
  reporter: process.env.CI ? 'github' : 'list',
  outputDir: 'test-results',
  use: {
    baseURL: appOrigin,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `bunx next start --hostname 127.0.0.1 --port ${appPort}`,
      // server-side content fetches go to the mock below, never to a backend
      // that happens to run on localhost
      env: { SERVER_API_ORIGIN: 'http://127.0.0.1:8090' },
      url: appOrigin,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // Public docs and legal content, which the frontend server fetches from
      // the API origin. Browser API traffic is still mocked per test.
      command: 'bun e2e/content-server.ts',
      url: 'http://127.0.0.1:8090/health',
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
  projects: [
    {
      name: 'chromium-desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 1000 },
      },
    },
    ...(matrix
      ? [
          {
            name: 'chromium-mobile',
            use: {
              ...devices['Pixel 7'],
            },
          },
        ]
      : []),
    ...(matrix
      ? [
          {
            name: 'webkit-desktop',
            use: {
              ...devices['Desktop Safari'],
              viewport: { width: 1440, height: 1000 },
            },
          },
        ]
      : []),
    {
      name: 'webkit-iphone',
      grep: matrix ? undefined : /@phone/,
      use: {
        ...devices['iPhone 13'],
      },
    },
  ],
})
