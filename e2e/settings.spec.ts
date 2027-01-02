import { expect, test, type Page } from '@playwright/test';

const score = (page: Page) => page.getByRole('region', { name: '樂譜' });
const summary = (page: Page) => page.getByRole('heading', { level: 2 });
const generate = (page: Page) => page.getByRole('button', { name: '產生練習曲' });
/**
 * 畫面上的整份樂譜；還沒畫完時是 null。
 *
 * AlphaTab 把譜分成幾塊依序畫出，所以看得到和弦圖不代表畫完了。
 * 每一塊都有圖，而且一路排到譜的底部，才算完成。
 */
const drawing = (page: Page) =>
  score(page).evaluate((region) => {
    const surface = region.querySelector<HTMLElement>('.at-surface');
    // z-index 1 是譜的分塊，其餘是游標
    const parts = [...(surface?.children ?? [])].filter((part) => getComputedStyle(part).zIndex === '1');
    if (!surface || parts.length === 0 || !parts.every((part) => part.querySelector('svg'))) return null;
    // 外框高度在排版完成時才定下來，上下留白相同
    const frame = surface.getBoundingClientRect();
    const boxes = parts.map((part) => part.getBoundingClientRect());
    const above = Math.min(...boxes.map(({ top }) => top)) - frame.top;
    const below = frame.bottom - Math.max(...boxes.map(({ bottom }) => bottom));
    return Math.abs(above - below) < 1 ? parts.map((part) => part.innerHTML).join('') : null;
  });

async function finishedDrawing(page: Page): Promise<string> {
  await expect.poll(() => drawing(page)).not.toBeNull();
  return (await drawing(page))!;
}

test('開啟就有一首預設練習曲', async ({ page }) => {
  await page.goto('/');
  await expect(summary(page)).toHaveText('流行・初階・G 大調・80 BPM・4 小節・編號 77');
  await expect(score(page).getByText('Em', { exact: true }).first()).toBeVisible();
});

test('改變設定不會換譜，按「產生練習曲」才會', async ({ page }) => {
  await page.goto('/');
  await expect(score(page).getByText('Em', { exact: true }).first()).toBeVisible();
  const before = await finishedDrawing(page);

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
  const before = await finishedDrawing(page);
  await generate(page).click();
  await expect.poll(async () => [null, before].includes(await drawing(page))).toBe(false);
});

test('只用鍵盤就能改設定並產生', async ({ page }) => {
  await page.goto('/');
  const focused = page.locator(':focus');
  await page.keyboard.press('Tab');
  await expect(focused).toHaveAccessibleName('日間配色');
  await page.keyboard.press('Tab');
  await expect(focused).toHaveAccessibleName('流行');
  await page.keyboard.press('Tab');
  await expect(focused).toHaveAccessibleName('初階');
  await page.keyboard.press('Tab');
  await expect(focused).toHaveAccessibleName('和弦按法');
  await page.keyboard.press('Tab');
  await expect(focused).toHaveAccessibleName('和弦色彩');
  await page.keyboard.press('ArrowDown');
  await expect(focused).toHaveValue('seventh');
  await page.keyboard.press('Tab');
  await expect(focused).toHaveAccessibleName('伴奏');
  await page.keyboard.press('Tab');
  await expect(focused).toHaveAccessibleName('把位');
  await page.keyboard.press('Tab');
  await expect(focused).toHaveAccessibleName('旋律目標');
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
  await expect(summary(page)).toHaveText(/^流行・初階・七和弦・D 大調・79 BPM・8 小節・編號 \d+$/);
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
  const wanted = await finishedDrawing(page);
  const seed = /編號 (\d+)/.exec(await summary(page).innerText())![1]!;

  await page.keyboard.press('n');
  await expect.poll(async () => [null, wanted].includes(await drawing(page))).toBe(false);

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
      .locator('.settings-panel form :is(input, button, output, label)')
      .evaluateAll((controls) => Math.max(...controls.map((control) => control.getBoundingClientRect().right)));
    expect(controlsRight).toBeLessThan(scoreLeft);
  });
}
