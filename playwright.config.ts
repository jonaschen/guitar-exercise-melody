import { defineConfig } from '@playwright/test';

const url = 'http://localhost:4173';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // 忙碌的電腦上，載入頁面與啟動音訊可能超過預設的 5 秒。只影響失敗時等多久，不會讓通過的測試變慢。
  timeout: 90_000,
  expect: { timeout: 20_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: url,
    channel: 'chrome', // 使用系統的 Chrome，不下載 Playwright 自帶的瀏覽器
    locale: 'zh-TW',
    actionTimeout: 20_000,
  },
  // 測試正式建置的結果，而不是開發伺服器
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url,
    reuseExistingServer: false,
  },
});
