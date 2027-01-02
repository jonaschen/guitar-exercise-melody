import { expect, test } from '@playwright/test';
import { cursorAtStart, skipCountIn } from './controls';

for (const { length, bridge, lastLine } of [
  { length: 16, bridge: [9, 12], lastLine: 13 },
  { length: 32, bridge: [17, 24], lastLine: 29 },
]) test(`${length} 小節：整首都看得到，可以只循環 B 段`, async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 160 * length }); // 整份譜都畫出來
  await page.goto('/');
  await expect(page.getByRole('button', { name: '播放' })).toBeEnabled();
  await page.getByRole('radio', { name: `${length} 小節` }).check();
  await page.getByRole('textbox', { name: '曲子編號' }).fill('2'); // 每首換行的位置不同，所以用固定的曲子
  await page.getByRole('button', { name: '找回這首' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText(`流行・初階・G 大調・80 BPM・${length} 小節`);
  const surface = page.locator('.at-surface');
  // 每行最左邊用強調色標出小節編號，最後一行由最後 4 小節之一開始
  await expect
    .poll(async () => {
      const numbers = await surface.locator('text[fill="#E5A95A" i]').allTextContents();
      return Math.max(0, ...numbers.map(Number));
    })
    .toBeGreaterThanOrEqual(lastLine);

  await page.getByRole('combobox', { name: '循環起點' }).selectOption(String(bridge[0]));
  await page.getByRole('combobox', { name: '循環終點' }).selectOption(String(bridge[1]));
  await cursorAtStart(page);
  await skipCountIn(page);
  const top = async () => (await page.locator('.at-cursor-beat').boundingBox())!.y;
  const firstLine = await top();
  await page.getByRole('button', { name: '循環', exact: true }).click();
  await page.getByRole('button', { name: '播放' }).click();
  await expect.poll(top).toBeGreaterThan(firstLine + 200); // 由 B 段開始，不是第一行
});
