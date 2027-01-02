import { expect, test, type Page } from '@playwright/test';
import { skipCountIn } from './controls';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const background = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
/** 譜上和弦名稱的顏色，以及明暗（0 最暗，255 最亮）；正在重新繪譜時是 NaN。 */
const brightness = async (page: Page) => {
  const color = await page
    .locator('.at-surface')
    .getByText('Em', { exact: true })
    .first()
    .evaluate((text) => getComputedStyle(text).fill);
  const channels = (color.match(/\d+/g) ?? []).slice(0, 3).map(Number);
  return channels.reduce((sum, channel) => sum + channel, 0) / channels.length;
};

test('預設深色；換成淺色時譜跟著換、播放不中斷，重新開啟後沿用', async ({ page }) => {
  await page.goto('/');
  await expect(button(page, '播放')).toBeEnabled();
  expect(await background(page)).toBe('rgb(20, 21, 26)');
  await expect.poll(() => brightness(page)).toBeGreaterThan(200);

  await skipCountIn(page);
  await button(page, '播放').click();
  const cursor = page.locator('.at-cursor-beat');
  const cursorX = async () => (await cursor.boundingBox())!.x;
  const start = await cursorX();
  await expect.poll(cursorX).toBeGreaterThan(start + 50);
  await button(page, '日間配色').click();
  await expect.poll(() => brightness(page)).toBeLessThan(60);
  expect(await background(page)).toBe('rgb(247, 244, 237)');
  await expect(button(page, '暫停')).toBeVisible();
  const after = await cursorX();
  await expect.poll(cursorX).toBeGreaterThan(after + 50);

  await page.reload();
  await expect(button(page, '夜間配色')).toBeVisible();
  await expect.poll(() => brightness(page)).toBeLessThan(60);
});
