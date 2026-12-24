import { defineConfig } from '@playwright/test';

const appURL = 'http://127.0.0.1:5173';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  reporter: 'list',
  use: { baseURL: appURL, browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: [
    {
      command: 'node --env-file-if-exists=server/.env.local server/test-server.js',
      url: 'http://127.0.0.1:3001/api/health',
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1',
      url: appURL,
      reuseExistingServer: false,
      timeout: 60_000,
      // GitHub Pages sets this to /<repository>/ for production builds.
      // E2E runs against the local root URL, so keep the router basename at /.
      env: { VITE_BASE_PATH: '/' },
    },
  ],
});
