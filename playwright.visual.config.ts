import { defineConfig } from '@playwright/test';

const baseURL = process.env.STORYBOOK_URL || 'http://127.0.0.1:6006';

export default defineConfig({
  testDir: './visual-tests',
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  reporter: 'list',
  use: { baseURL },
  expect: { toHaveScreenshot: { animations: 'disabled', maxDiffPixelRatio: 0.02 } },
  webServer: process.env.STORYBOOK_URL ? undefined : {
    command: 'node server/static-server.js storybook-static 6006',
    url: baseURL,
    // Always test the freshly built Storybook artifact instead of reusing a
    // stale local dev server that may render different component dimensions.
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
