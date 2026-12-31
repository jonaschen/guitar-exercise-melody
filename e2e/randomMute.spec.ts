import { expect, test, type Page } from '@playwright/test';
import { listen, loudest, record, SILENCE } from './audio';
import { cursorAtStart, skipCountIn } from './controls';

const playButton = (page: Page) => page.getByRole('button', { name: '播放' });
const pauseButton = (page: Page) => page.getByRole('button', { name: '暫停' });
const checkbox = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true });
const pick = (page: Page, name: string, option: string) =>
  page.getByRole('combobox', { name }).selectOption(option);
const loopButton = (page: Page) => page.getByRole('button', { name: '循環', exact: true });
const cursorX = async (page: Page) => (await page.locator('.at-cursor-beat').boundingBox())!.x;

async function recall(page: Page, seed: number) {
  await page.getByRole('textbox', { name: '曲子編號' }).fill(String(seed));
  await page.getByRole('button', { name: '找回這首' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(new RegExp(`編號 ${seed}$`));
  await expect(playButton(page)).toBeEnabled();
}
async function onlyMetronome(page: Page) {
  for (const part of ['旋律', '和弦', '鼓']) await checkbox(page, part).uncheck();
  await checkbox(page, '節拍器').check();
}
async function muteHalf(page: Page) {
  await checkbox(page, '隨機靜音').check();
  await pick(page, '隨機靜音的比例', '50%');
}

test.beforeEach(async ({ page }) => {
  await listen(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await cursorAtStart(page);
  await skipCountIn(page);
});

test('只循環一小節：每輪不響的拍不同，接點沒有停頓，游標留在那一小節', async ({ page }) => {
  await recall(page, 4);
  await onlyMetronome(page);
  await page.getByRole('slider', { name: '播放速度' }).fill('120'); // 96 BPM
  await muteHalf(page);
  await pick(page, '循環終點', '1');
  await loopButton(page).click();
  await expect(playButton(page)).toBeEnabled();
  const bar = (await page.locator('.at-cursor-bar').boundingBox())!;
  const range = (await page.locator('.at-selection > *').boundingBox())!;
  expect(range.width).toBeLessThan(bar.width * 1.1);

  const sounds = (await record(page, 10_200, () => playButton(page).click())).filter(({ peak }) => peak > SILENCE);
  const start = sounds[0]!.time;
  const beats = sounds
    .filter(({ time }, index) => index === 0 || time - sounds[index - 1]!.time > 0.06)
    .map(({ time }) => (time - start) / (60 / 96));
  // 編號 4 的前四輪：只有第 1 拍；第 2、4 拍；第 1、2、3 拍；全部
  const expected = [0, 5, 7, 8, 9, 10, 12, 13, 14, 15];
  beats.slice(0, expected.length).forEach((beat, index) => expect(Math.abs(beat - expected[index]!)).toBeLessThan(0.05));
  expect(beats.length).toBeGreaterThanOrEqual(expected.length);
  const x = await cursorX(page);
  expect(x).toBeGreaterThan(range.x - 1);
  expect(x).toBeLessThan(range.x + range.width);
});

test('剛好全部靜音時完全無聲，不會補回整排；其他曲子照常響', async ({ page }) => {
  await onlyMetronome(page);
  await pick(page, '節拍器', '只響 2、4');
  await checkbox(page, '間隙靜音').check();
  await pick(page, '響的小節數', '1');
  await pick(page, '靜的小節數', '4');
  await muteHalf(page);
  await recall(page, 7); // 整首只剩第 1 小節的第 2、4 拍，剛好都被拿掉
  expect(await loudest(page, 5000, () => playButton(page).click())).toBeLessThan(SILENCE);

  await checkbox(page, '隨機靜音').uncheck();
  await page.getByRole('button', { name: '停止' }).click();
  expect(await loudest(page, 3000, () => playButton(page).click())).toBeGreaterThan(SILENCE * 5);
});

test('循環播放中開啟與關閉隨機靜音，都從原處繼續並留在範圍內，譜上沒有反覆記號', async ({ page }) => {
  await pick(page, '循環起點', '2');
  await pick(page, '循環終點', '3');
  await loopButton(page).click();
  const notation = () => page.locator('.at-surface svg').first().innerHTML();
  const before = await notation();
  const range = (await page.locator('.at-selection > *').boundingBox())!;
  await page.getByRole('slider', { name: '播放速度' }).fill('120'); // 一輪 5 秒
  await playButton(page).click();
  const middle = range.x + range.width / 2;
  await expect.poll(() => cursorX(page), { intervals: [100] }).toBeGreaterThan(middle);

  await checkbox(page, '隨機靜音').check();
  await page.waitForTimeout(500);
  expect(await cursorX(page)).toBeGreaterThan(middle - 20); // 沒有跳回範圍的起點
  await expect.poll(() => cursorX(page), { intervals: [100] }).toBeLessThan(middle); // 第二輪
  await expect.poll(() => cursorX(page), { intervals: [100] }).toBeGreaterThan(middle);

  await checkbox(page, '隨機靜音').uncheck(); // 展開後的第二輪，換算回譜上的同一個位置
  await page.waitForTimeout(500);
  const x = await cursorX(page);
  expect(x).toBeGreaterThan(middle - 20);
  expect(x).toBeLessThan(range.x + range.width + 1);
  await expect(pauseButton(page)).toBeVisible();
  expect(await loudest(page, 1000)).toBeGreaterThan(SILENCE);
  expect((await page.locator('.at-selection > *').boundingBox())!).toEqual(range);
  expect(await notation()).toBe(before);
});

test('開著隨機靜音清除循環，會播到曲子最後並停止', async ({ page }) => {
  await checkbox(page, '隨機靜音').check();
  await pick(page, '循環起點', '4');
  await loopButton(page).click();
  await page.getByRole('slider', { name: '播放速度' }).fill('120'); // 一小節 2.5 秒
  await playButton(page).click();
  await page.waitForTimeout(3500); // 第二輪
  await page.getByRole('button', { name: '清除循環' }).click();
  await expect(pauseButton(page)).toBeVisible();
  await expect(playButton(page)).toBeVisible({ timeout: 6000 });
});
