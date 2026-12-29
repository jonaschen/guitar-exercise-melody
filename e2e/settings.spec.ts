import { expect, test, type Page } from '@playwright/test';

const score = (page: Page) => page.getByRole('region', { name: '樂譜' });
const summary = (page: Page) => page.getByRole('heading', { level: 2 });
const generate = (page: Page) => page.getByRole('button', { name: '產生練習曲' });
/** 畫面上的整份樂譜。游標不是 SVG，不會影響比較。 */
const drawing = (page: Page) =>
  score(page).locator('svg').evaluateAll((parts) => parts.map((part) => part.outerHTML).join(''));

test('開啟就有一首預設練習曲', async ({ page }) => {
  await page.goto('/');
  await expect(summary(page)).toHaveText('流行・初階・G 大調・80 BPM・4 小節・編號 77');
  await expect(score(page).getByText('Em', { exact: true }).first()).toBeVisible();
});

test('改變設定不會換譜，按「產生練習曲」才會', async ({ page }) => {
  await page.goto('/');
  await expect(score(page).getByText('Em', { exact: true }).first()).toBeVisible();
  const before = await drawing(page);

  await page.getByRole('radio', { name: 'A', exact: true }).check();
  await page.getByRole('radio', { name: '8 小節' }).check();
  await page.waitForTimeout(500); // 若會換譜，這段時間足夠重新繪製
  expect(await drawing(page)).toBe(before);
  await expect(summary(page)).toContainText('G 大調');

  await generate(page).click();
  await expect(summary(page)).toHaveText(/^流行・初階・A 大調・80 BPM・8 小節・編號 \d+$/);
  await expect(score(page).getByText('E', { exact: true }).first()).toBeVisible();
  await expect(score(page).getByText('Em', { exact: true })).toHaveCount(0);
});

test('相同設定再按一次，會換一首', async ({ page }) => {
  await page.goto('/');
  await expect(score(page).getByText('Em', { exact: true }).first()).toBeVisible();
  const before = await drawing(page);
  await generate(page).click();
  await expect.poll(() => drawing(page)).not.toBe(before);
});

test('只用鍵盤就能改設定並產生', async ({ page }) => {
  await page.goto('/');
  const focused = page.locator(':focus');
  await page.keyboard.press('Tab');
  await expect(focused).toHaveAccessibleName('流行');
  await page.keyboard.press('Tab');
  await expect(focused).toHaveAccessibleName('初階');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await expect(focused).toHaveAccessibleName('D');
  await page.keyboard.press('Tab');
  await expect(focused).toHaveAccessibleName('速度');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await expect(focused).toHaveAccessibleName('8 小節');
  await page.keyboard.press('Tab');
  await expect(focused).toHaveAccessibleName('產生練習曲');
  await page.keyboard.press('Enter');
  await expect(summary(page)).toHaveText(/^流行・初階・D 大調・79 BPM・8 小節・編號 \d+$/);
});

test('播放中產生新曲會停止播放，之後可以播放新曲', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '播放' }).click();
  await expect(page.getByRole('button', { name: '暫停' })).toBeVisible();
  await generate(page).click();
  await expect(page.getByRole('button', { name: '播放' })).toBeEnabled();
  await page.getByRole('button', { name: '播放' }).click();
  await expect(page.getByRole('button', { name: '暫停' })).toBeVisible();
});

test('按 N 換一首；輸入原本的編號找回同一首', async ({ page }) => {
  await page.goto('/');
  await expect(score(page).getByText('Em', { exact: true }).first()).toBeVisible();
  await page.getByRole('radio', { name: 'D', exact: true }).check();
  await page.keyboard.press('n');
  await expect(summary(page)).toContainText('D 大調');
  await expect(score(page).getByText('Em', { exact: true })).toHaveCount(0);
  const wanted = await drawing(page);
  const seed = /編號 (\d+)/.exec(await summary(page).innerText())![1]!;

  await page.keyboard.press('n');
  await expect.poll(() => drawing(page)).not.toBe(wanted);

  // 重新開啟網站後也找得回來
  await page.reload();
  await expect(score(page).getByText('Em', { exact: true }).first()).toBeVisible();
  await page.getByRole('radio', { name: 'D', exact: true }).check();
  await page.getByRole('textbox', { name: '曲子編號' }).fill(seed);
  await page.keyboard.press('Enter');
  await expect(summary(page)).toContainText(`編號 ${seed}`);
  await expect.poll(() => drawing(page)).toBe(wanted);
});

for (const width of [1024, 1440]) {
  test(`${width} px 寬時，左側面板的控制項不會蓋到樂譜`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const scoreLeft = (await score(page).boundingBox())!.x;
    const controlsRight = await page
      .locator('form :is(input, button, output, label)')
      .evaluateAll((controls) => Math.max(...controls.map((control) => control.getBoundingClientRect().right)));
    expect(controlsRight).toBeLessThan(scoreLeft);
  });
}
