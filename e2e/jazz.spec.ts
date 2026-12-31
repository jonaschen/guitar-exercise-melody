import { expect, test, type Page } from '@playwright/test';
import { cursorAtStart, skipCountIn } from './controls';

const chord = (page: Page, symbol: string) => page.locator('.at-surface').getByText(symbol, { exact: true });

test('選爵士會換成可用的調，產生後看得到 ii–V–I 並能以搖擺播放', async ({ page }) => {
  // 頂端的和弦圖與最後一行要同時在畫面內：AlphaTab 會收起離畫面太遠的行
  await page.setViewportSize({ width: 1280, height: 2400 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: '播放' })).toBeEnabled();
  await page.getByRole('radio', { name: '爵士' }).check();
  await expect(page.getByRole('radio', { name: 'G', exact: true })).toBeChecked();
  await page.getByRole('radio', { name: 'C', exact: true }).check();
  await page.getByRole('button', { name: '產生練習曲' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(/^爵士・初階・C 大調・80 BPM・4 小節・編號 \d+$/);
  await cursorAtStart(page);
  // 和弦圖一次，轉換處一次
  for (const symbol of ['Dm7', 'G7', 'Cmaj7']) await expect(chord(page, symbol)).toHaveCount(2);
  await expect(page.getByRole('checkbox', { name: '自動' })).toBeChecked();

  await skipCountIn(page);
  const cursor = page.locator('.at-cursor-beat');
  const start = (await cursor.boundingBox())!.x;
  await page.getByRole('button', { name: '播放' }).click();
  await expect.poll(async () => (await cursor.boundingBox())!.x).toBeGreaterThan(start + 50);
});
