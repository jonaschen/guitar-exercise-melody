import { expect, test, type Page } from '@playwright/test';
import { listen, loudest, SILENCE } from './audio';
import { cursorAtStart, skipCountIn } from './controls';

const playButton = (page: Page) => page.getByRole('button', { name: '播放' });
const pauseButton = (page: Page) => page.getByRole('button', { name: '暫停' });
const cursorX = async (page: Page) => (await page.locator('.at-cursor-beat').boundingBox())!.x;
const mute = async (page: Page) => {
  for (const part of ['旋律', '和弦', '鼓']) await page.getByRole('checkbox', { name: part, exact: true }).uncheck();
};
/** 按下播放到游標開始移動的毫秒數。 */
async function timeToStart(page: Page) {
  const start = await cursorX(page);
  await playButton(page).click();
  const from = Date.now();
  await expect.poll(() => cursorX(page), { intervals: [50] }).toBeGreaterThan(start + 5);
  return Date.now() - from;
}

test.beforeEach(async ({ page }) => {
  await listen(page);
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await cursorAtStart(page);
});

test('播放前先數一小節，這時游標停在曲首；關閉後立刻開始，換曲後仍關閉', async ({ page }) => {
  // 80 BPM 的一小節是 3 秒
  const withCountIn = await timeToStart(page);
  expect(withCountIn).toBeGreaterThan(2700);
  expect(withCountIn).toBeLessThan(4500);

  await page.getByRole('button', { name: '停止' }).click();
  await expect(playButton(page)).toBeVisible();
  await skipCountIn(page);
  await page.keyboard.press('n');
  await expect(page.getByRole('heading', { level: 2 })).not.toContainText('編號 77');
  await expect(playButton(page)).toBeEnabled();
  expect(await timeToStart(page)).toBeLessThan(1500);
});

test('節拍器與其他聲部都靜音時，仍聽得到預備拍，音量跟著節拍器', async ({ page }) => {
  await mute(page);
  await playButton(page).click();
  const full = await loudest(page, 2000);
  expect(full).toBeGreaterThan(SILENCE * 5);
  await page.waitForTimeout(1500); // 預備拍結束
  expect(await loudest(page)).toBeLessThan(SILENCE);
  await page.getByRole('button', { name: '停止' }).click();

  await page.getByRole('slider', { name: '節拍器音量' }).fill('30');
  await playButton(page).click();
  expect((await loudest(page, 2000)) / full).toBeCloseTo(0.3, 1);

  // 節拍器音量調到 0，仍聽得到很小聲的預備拍，不會只剩一段空白
  await page.getByRole('button', { name: '停止' }).click();
  await page.getByRole('slider', { name: '節拍器音量' }).fill('0');
  await playButton(page).click();
  expect(await loudest(page, 2000)).toBeGreaterThan(SILENCE);
});

test('數到一半可以暫停與停止', async ({ page }) => {
  const start = await cursorX(page);
  await playButton(page).click();
  await page.waitForTimeout(1000);
  await pauseButton(page).click();
  await expect(playButton(page)).toBeVisible();
  expect(await cursorX(page)).toBe(start);

  await playButton(page).click();
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: '停止' }).click();
  await expect(playButton(page)).toBeVisible();
  await page.waitForTimeout(300);
  expect(await loudest(page)).toBeLessThan(SILENCE); // 不會繼續數
});

test('數拍時就捲到要彈的那一行', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 560 });
  const isFullyVisible = () =>
    page.evaluate(() => {
      const line = document.querySelector('.at-cursor-bar')!.getBoundingClientRect();
      return line.top >= document.querySelector('.playback-bar')!.getBoundingClientRect().bottom - 1 && line.bottom <= innerHeight + 1;
    });
  expect(await isFullyVisible()).toBe(false); // 視窗矮，第一行的下半露在外面
  await page.keyboard.press('Space');
  await expect.poll(isFullyVisible, { timeout: 2000 }).toBe(true); // 預備拍是 3 秒
});
