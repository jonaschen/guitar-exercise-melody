import { expect, test, type Page } from '@playwright/test';

// 樂譜字型（SMuFL）的字元
const TREBLE_CLEF = '\u{E050}';
const TAB_CLEF = '\u{E06D}';
const PERCUSSION_CLEF = '\u{E069}';

const score = (page: Page) => page.getByRole('region', { name: '樂譜' });
const playButton = (page: Page) => page.getByRole('button', { name: '播放' });
const pauseButton = (page: Page) => page.getByRole('button', { name: '暫停' });

async function cursorX(page: Page) {
  const box = await page.locator('.at-cursor-beat').boundingBox();
  return box!.x;
}

test('顯示旋律的五線譜與六線譜，以及和弦名稱', async ({ page }) => {
  const musicFont = page.waitForResponse(/Bravura\.\w+$/);
  await page.goto('/');
  expect((await musicFont).ok()).toBe(true);

  for (const chord of ['G', 'D', 'Em', 'C']) {
    await expect(score(page).getByText(chord, { exact: true }).first()).toBeVisible();
  }
  // 旋律有五線譜與六線譜，和弦只有六線譜；鼓軌不顯示
  await expect(score(page).getByText(TREBLE_CLEF)).toHaveCount(1);
  await expect(score(page).getByText(TAB_CLEF)).toHaveCount(2);
  await expect(score(page).getByText(PERCUSSION_CLEF)).toHaveCount(0);
});

test('播放後游標前進，暫停後停住，再播放會從原處繼續', async ({ page }) => {
  await page.goto('/');
  await playButton(page).click();

  // 第 1 小節第 1 拍到第 3 拍在同一行，游標必定往右
  await expect(pauseButton(page)).toBeVisible();
  const start = await cursorX(page);
  await expect.poll(() => cursorX(page)).toBeGreaterThan(start + 40);

  await pauseButton(page).click();
  await expect(playButton(page)).toBeVisible();
  await page.waitForTimeout(300); // 等游標動畫結束
  const paused = await cursorX(page);
  expect(paused).toBeGreaterThan(start);
  await page.waitForTimeout(1000); // 80 BPM 的一拍是 750 ms，沒停住的話一定會移動
  expect(await cursorX(page)).toBe(paused);

  await playButton(page).click();
  await expect.poll(() => cursorX(page)).toBeGreaterThan(paused);
});

test('音色檔載入中：譜面先出現，播放鈕停用並顯示進度', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/soundfont/*', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/');

  await expect(score(page).getByText('Em', { exact: true }).first()).toBeVisible();
  await expect(playButton(page)).toBeDisabled();
  await expect(page.getByRole('progressbar')).toBeVisible();

  release();
  await expect(playButton(page)).toBeEnabled();
  await expect(page.getByRole('progressbar')).toHaveCount(0);
});

test('音色檔載入失敗時會說明', async ({ page }) => {
  await page.route('**/soundfont/*', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('音色檔載入失敗');
  await expect(playButton(page)).toBeDisabled();
});
