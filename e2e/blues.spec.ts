import { expect, test, type Page } from '@playwright/test';
import { cursorAtStart, skipCountIn } from './controls';

const summary = (page: Page) => page.getByRole('heading', { level: 2 });
const chord = (page: Page, symbol: string) => page.locator('.at-surface').getByText(symbol, { exact: true });

test('選藍調會換成可用的調與 12 小節，產生後看得到和弦並能播放', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: '播放' })).toBeEnabled();
  await page.getByRole('radio', { name: '藍調' }).check();
  await expect(page.getByRole('radio', { name: 'A', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: '12 小節' })).toBeChecked();
  await page.getByRole('radio', { name: 'E', exact: true }).check();
  await expect(summary(page)).toContainText('流行'); // 按下按鈕才換

  await page.getByRole('button', { name: '產生練習曲' }).click();
  await expect(summary(page)).toHaveText(/^藍調・初階・E 調・80 BPM・12 小節・編號 \d+$/);
  // AlphaTab 只畫畫面附近的幾行，先捲到最後，12 小節才會都畫出來
  await cursorAtStart(page);
  await page.getByText('第三方授權').scrollIntoViewIfNeeded();
  // 和弦圖一次，加上每次轉換：E7 在第 1、7、11 小節，A7 在 5、10，B7 在 9、12
  await expect(chord(page, 'E7')).toHaveCount(4);
  await expect(chord(page, 'A7')).toHaveCount(3);
  await expect(chord(page, 'B7')).toHaveCount(3);
  await expect(page.getByRole('combobox', { name: '循環終點' })).toHaveValue('12');

  await skipCountIn(page);
  await cursorAtStart(page);
  const cursor = page.locator('.at-cursor-beat');
  const start = (await cursor.boundingBox())!.x;
  await page.getByRole('button', { name: '播放' }).click();
  await expect.poll(async () => (await cursor.boundingBox())!.x).toBeGreaterThan(start + 50);
});
