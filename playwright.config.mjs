import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: process.env.BENCH ? '**/benchmark.spec.mjs' : '**/app.spec.mjs',
  workers: 1,
  timeout: 45000,
  expect: { timeout: 10000 },
  use: { baseURL: 'http://127.0.0.1:4173', viewport: { width: 1280, height: 800 } },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium', launchOptions: { args: ['--enable-unsafe-swiftshader'] } },
    },
    ...(process.env.CROSS_BROWSER
      ? ['firefox', 'webkit'].map((browserName) => ({ name: browserName, use: { browserName } }))
      : []),
  ],
  webServer: { command: 'node scripts/serve.mjs', url: 'http://127.0.0.1:4173/', reuseExistingServer: false },
})
