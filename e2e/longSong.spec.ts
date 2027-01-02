import { expect, test } from '@playwright/test';
import { cursorAtStart, skipCountIn } from './controls';

test('16 小節：整首都看得到，可以只循環 B 段', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 2600 }); // 整份譜都畫出來
  await page.goto('/');
  await expect(page.getByRole('button', { name: '播放' })).toBeEnabled();
  await page.getByRole('radio', { name: '16 小節' }).check();
  await page.getByRole('textbox', { name: '曲子編號' }).fill('2'); // 每首換行的位置不同，所以用固定的曲子
  await page.getByRole('button', { name: '找回這首' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(/^流行・初階・G 大調・80 BPM・16 小節/);
  const surface = page.locator('.at-surface');
  // 每行最左邊用強調色標出小節編號，最後一行由第 13 小節或之後開始
  await expect
    .poll(async () => {
      const numbers = await surface.locator('text[fill="#E5A95A" i]').allTextContents();
      return Math.max(0, ...numbers.map(Number));
    })
    .toBeGreaterThanOrEqual(13);

  await page.getByRole('combobox', { name: '循環起點' }).selectOption('9');
  await page.getByRole('combobox', { name: '循環終點' }).selectOption('12');
  await cursorAtStart(page);
  await skipCountIn(page);
  const top = async () => (await page.locator('.at-cursor-beat').boundingBox())!.y;
  const firstLine = await top();
  await page.getByRole('button', { name: '循環', exact: true }).click();
  await page.getByRole('button', { name: '播放' }).click();
  await expect.poll(top).toBeGreaterThan(firstLine + 200); // 由第 9 小節開始，不是第一行
});
