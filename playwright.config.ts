import { defineConfig } from '@playwright/test';

const url = 'http://localhost:4173';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: url,
    channel: 'chrome', // 使用系統的 Chrome，不下載 Playwright 自帶的瀏覽器
    locale: 'zh-TW',
    actionTimeout: 5_000,
  },
  // 測試正式建置的結果，而不是開發伺服器
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url,
    reuseExistingServer: false,
  },
});
