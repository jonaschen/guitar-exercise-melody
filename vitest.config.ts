import { defineConfig } from 'vitest/config';

// 不沿用 vite.config.ts：AlphaTab 外掛會在每次啟動時複製數 MB 的字型與音色檔，測試不需要。
export default defineConfig({
  test: {
    projects: [
      { test: { name: 'node', environment: 'node', include: ['{src,tests}/**/*.test.ts'] } },
      { test: { name: 'ui', environment: 'jsdom', include: ['src/**/*.test.tsx'] } },
    ],
  },
});
