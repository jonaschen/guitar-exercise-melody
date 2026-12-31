import { expect, test, type Page } from '@playwright/test';
import { listen, loudest, record, SILENCE } from './audio';
import { cursorAtStart, skipCountIn } from './controls';

const playButton = (page: Page) => page.getByRole('button', { name: '播放' });
const checkbox = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true });
const pick = (page: Page, name: string, value: number) =>
  page.getByRole('combobox', { name }).selectOption(String(value));
const cursorX = async (page: Page) => (await page.locator('.at-cursor-beat').boundingBox())!.x;

/** 80 BPM 的一小節是 3 秒。由按下播放後第一個聲音算起，每小節後段是否聽得到；上一個音的尾音約 0.75 秒才消失。 */
async function soundingBars(page: Page, bars: number) {
  const sounds = await record(page, bars * 3000 + 700, () => playButton(page).click());
  const start = sounds.find(({ peak }) => peak > SILENCE)!.time;
  return Array.from({ length: bars }, (_, bar) => {
    const inBar = sounds.filter(({ time }) => time > start + bar * 3 + 1.1 && time < start + bar * 3 + 2.8);
    return Math.max(...inBar.map(({ peak }) => peak)) > SILENCE;
  });
}

test.beforeEach(async ({ page }) => {
  await listen(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await cursorAtStart(page);
});

test('響 1 靜 1：靜的小節音樂與節拍器都不響，游標照常前進', async ({ page }) => {
  await skipCountIn(page);
  await checkbox(page, '節拍器').check();
  await checkbox(page, '間隙靜音').check();
  await pick(page, '響的小節數', 1);
  await pick(page, '靜的小節數', 1);
  const start = await cursorX(page);
  // 停在第 2 小節結束前，那時已經安靜 2 秒多
  await playButton(page).click();
  await page.waitForTimeout(5500);
  expect(await cursorX(page)).toBeGreaterThan(start + 250);
  await page.getByRole('button', { name: '停止' }).click();
  expect(await soundingBars(page, 4)).toEqual([true, false, true, false]);
});

test('音樂不靜音時，只有節拍器有間隙', async ({ page }) => {
  await skipCountIn(page);
  await checkbox(page, '間隙靜音').check();
  await checkbox(page, '音樂也靜音').uncheck();
  expect(await soundingBars(page, 4)).toEqual([true, true, true, true]); // 節拍器關閉，聽到的是音樂
  await expect(playButton(page)).toBeEnabled();

  for (const part of ['旋律', '和弦', '鼓']) await checkbox(page, part).uncheck();
  await checkbox(page, '節拍器').check();
  expect(await soundingBars(page, 4)).toEqual([true, true, false, false]);
});

test('循環時由循環的起點算起；清除循環後恢復由曲首算起', async ({ page }) => {
  await skipCountIn(page);
  await checkbox(page, '間隙靜音').check();
  await pick(page, '循環起點', 3);
  await page.getByRole('button', { name: '循環', exact: true }).click();
  await expect(playButton(page)).toBeEnabled();
  expect(await soundingBars(page, 2)).toEqual([true, true]); // 第 3、4 小節
  await page.getByRole('button', { name: '停止' }).click();

  await page.getByRole('button', { name: '清除循環' }).click();
  await page.getByRole('button', { name: '停止' }).click();
  expect(await soundingBars(page, 3)).toEqual([true, true, false]);
});

test('播放中設定循環，會跳到範圍的起點並留在範圍內', async ({ page }) => {
  await skipCountIn(page);
  await checkbox(page, '間隙靜音').check();
  const start = await cursorX(page);
  await playButton(page).click();
  await expect.poll(() => cursorX(page)).toBeGreaterThan(start + 20);
  await pick(page, '循環起點', 3);
  await page.getByRole('button', { name: '循環', exact: true }).click();
  const range = (await page.locator('.at-selection > *').boundingBox())!;
  await expect.poll(() => cursorX(page)).toBeGreaterThan(range.x);
  await page.waitForTimeout(1000);
  await expect(page.getByRole('button', { name: '暫停' })).toBeVisible();
  expect(await loudest(page, 1000)).toBeGreaterThan(SILENCE);
  expect(await cursorX(page)).toBeGreaterThan(range.x);
});

test('從靜的小節中間開始，退回那一小節的開頭，數一小節再走', async ({ page }) => {
  await checkbox(page, '間隙靜音').check();
  await pick(page, '響的小節數', 1);
  const bar = (await page.locator('.at-cursor-bar').boundingBox())!;
  // 點第 2 小節偏後的位置
  await page.mouse.click(bar.x + bar.width + 130, bar.y + 60);
  await expect.poll(() => cursorX(page)).toBeGreaterThan(bar.x + bar.width + 60);
  const middle = await cursorX(page);
  await playButton(page).click();
  await expect.poll(() => cursorX(page), { timeout: 1000 }).toBeLessThan(middle - 20);
  const barStart = await cursorX(page);
  expect(barStart).toBeGreaterThan(bar.x + bar.width); // 仍在第 2 小節
  await page.waitForTimeout(2000); // 預備拍是 3 秒
  expect(await cursorX(page)).toBe(barStart);
  await expect.poll(() => cursorX(page)).toBeGreaterThan(barStart + 5);
});
