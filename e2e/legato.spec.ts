import { expect, test } from '@playwright/test';
import { cursorAtStart, skipCountIn } from './controls';

test('選圓滑音時，譜上標出槌音與勾音，搖擺的曲子也能播放', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 2400 }); // 整份譜都畫出來
  await page.goto('/');
  await expect(page.getByRole('button', { name: '播放' })).toBeEnabled();
  await page.getByRole('radio', { name: '爵士' }).check();
  await page.getByRole('radio', { name: '中階' }).check();
  await page.getByRole('radio', { name: 'C', exact: true }).check();
  await page.getByRole('combobox', { name: '旋律目標' }).selectOption('圓滑音');
  // 這一首槌音、勾音、滑音都有
  await page.getByRole('textbox', { name: '曲子編號' }).fill('10');
  await page.getByRole('button', { name: '找回這首' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(/^爵士・中階・圓滑音・C 大調.*編號 10$/);
  for (const mark of ['H', 'P', 'sl.']) {
    await expect(page.locator('.at-surface').getByText(mark, { exact: true }).first()).toBeVisible();
  }

  await cursorAtStart(page);
  await skipCountIn(page);
  const cursor = page.locator('.at-cursor-beat');
  const start = (await cursor.boundingBox())!.x;
  await page.getByRole('button', { name: '播放' }).click();
  await expect.poll(async () => (await cursor.boundingBox())!.x).toBeGreaterThan(start + 100);
});
