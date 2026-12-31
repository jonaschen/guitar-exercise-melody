import { expect, test, type Page } from '@playwright/test';

const choose = (page: Page, name: string, option: string) => page.getByRole('combobox', { name }).selectOption(option);
const chord = (page: Page, symbol: string) => page.locator('.at-surface').getByText(symbol, { exact: true });

test('中階可以選封閉和弦與七和弦，標題寫出來，換成初階後改回開放並提示', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: '播放' })).toBeEnabled();
  await page.getByRole('radio', { name: '中階' }).check();
  await choose(page, '和弦按法', '封閉');
  await choose(page, '和弦色彩', '七和弦');
  await page.getByRole('radio', { name: 'C', exact: true }).check();
  await page.getByRole('button', { name: '產生練習曲' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(
    /^流行・中階・封閉和弦・七和弦・C 大調・80 BPM・4 小節・編號 \d+$/,
  );
  for (const symbol of ['Cmaj7', 'G7', 'Fmaj7']) await expect(chord(page, symbol).first()).toBeVisible();

  await page.getByRole('radio', { name: '初階' }).check();
  await expect(page.getByRole('combobox', { name: '和弦按法' }).locator('option')).toHaveText(['開放', '封閉（中階開始提供）']);
  await expect(page.getByRole('option', { name: '封閉（中階開始提供）' })).toBeDisabled();
  await expect(page.getByRole('status', { name: '自動更改的設定' })).toContainText('和弦按法：封閉 → 開放');
  await page.getByRole('button', { name: '產生練習曲' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText('流行・初階・七和弦・C 大調');
});
