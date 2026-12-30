import { expect, test, type Page } from '@playwright/test';
import { skipCountIn } from './controls';

const playButton = (page: Page) => page.getByRole('button', { name: '播放' });
const highlight = (page: Page) => page.locator('.at-selection > *');
const boxOf = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;

/** 開啟預設曲並以最快速度播放；4 小節在這個寬度排成一行。 */
async function open(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await page.getByRole('slider', { name: '播放速度' }).fill('120');
  await skipCountIn(page);
}
async function loop(page: Page, from: number, to: number) {
  await page.getByRole('combobox', { name: '循環起點' }).selectOption(String(from));
  await page.getByRole('combobox', { name: '循環終點' }).selectOption(String(to));
  await page.getByRole('button', { name: '循環', exact: true }).click();
}

/** 播放一段時間，回傳經過的小節（以小節游標的左緣表示）與往回跳的次數。 */
async function watchBars(page: Page, milliseconds: number) {
  return page.evaluate(async (duration) => {
    const cursor = document.querySelector('.at-cursor-bar')!;
    const seen: number[] = [];
    const start = performance.now();
    while (performance.now() - start < duration) {
      const left = Math.round(cursor.getBoundingClientRect().left);
      if (left !== seen.at(-1)) seen.push(left);
      await new Promise(requestAnimationFrame);
    }
    return { bars: new Set(seen).size, returns: seen.filter((left, index) => left < seen[index - 1]!).length };
  }, milliseconds);
}

test('只循環選定的小節，並在譜上標示範圍', async ({ page }) => {
  await open(page);
  const firstBar = await boxOf(page, '.at-cursor-bar');
  await loop(page, 2, 3);
  await expect(highlight(page)).toHaveCount(1);
  const range = await boxOf(page, '.at-selection > *');
  expect(range.x).toBeGreaterThanOrEqual(firstBar.x + firstBar.width - 2); // 不含第 1 小節
  expect(range.width).toBeGreaterThan(firstBar.width); // 有兩小節

  await playButton(page).click();
  await expect.poll(async () => (await boxOf(page, '.at-cursor-bar')).x).toBeGreaterThan(firstBar.x + 10);
  // 96 BPM 的兩小節是 5 秒，11 秒內至少回到起點兩次
  expect(await watchBars(page, 11_000)).toEqual({ bars: 2, returns: 2 });
});

test('清除循環後，標示消失並播完整首', async ({ page }) => {
  await open(page);
  await loop(page, 1, 1);
  await playButton(page).click();
  expect(await watchBars(page, 3500)).toEqual({ bars: 1, returns: 0 }); // 一小節 2.5 秒，仍在第 1 小節

  await page.getByRole('button', { name: '清除循環' }).click();
  await expect(highlight(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: '暫停' })).toBeVisible(); // 播放不中斷
  expect((await watchBars(page, 8000)).bars).toBe(4);
  await expect(playButton(page)).toBeVisible(); // 播完就停
});

test('停止時回到循環的起點', async ({ page }) => {
  await open(page);
  await loop(page, 3, 4);
  const range = await boxOf(page, '.at-selection > *');
  await playButton(page).click();
  await page.waitForTimeout(3500); // 進入第 4 小節
  await page.getByRole('button', { name: '停止' }).click();
  await expect.poll(async () => Math.abs((await boxOf(page, '.at-cursor-bar')).x - range.x)).toBeLessThan(5);
});

test('產生新曲時清除循環', async ({ page }) => {
  await open(page);
  await loop(page, 2, 2);
  await expect(highlight(page)).toHaveCount(1);
  await page.keyboard.press('n');
  await expect(page.getByRole('heading', { level: 2 })).not.toContainText('編號 77');
  await expect(highlight(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: '循環', exact: true })).toBeVisible();
  await expect(page.getByRole('combobox', { name: '循環起點' })).toHaveValue('1');

  await expect(playButton(page)).toBeEnabled();
  await playButton(page).click();
  expect(await watchBars(page, 9000)).toEqual({ bars: 4, returns: 0 }); // 4 小節 10 秒
  await expect(playButton(page)).toBeVisible(); // 播完就停，沒有循環
});

test('點譜或在譜上拖曳，不會改變循環範圍', async ({ page }) => {
  await open(page);
  await loop(page, 2, 3);
  const before = await boxOf(page, '.at-selection > *');
  const y = before.y + 40;
  await page.mouse.click(before.x + 40, y);
  await page.mouse.move(before.x + 40, y);
  await page.mouse.down();
  await page.mouse.move(before.x + before.width + 60, y, { steps: 5 });
  await page.mouse.up();
  await expect(highlight(page)).toHaveCount(1);
  expect(await boxOf(page, '.at-selection > *')).toEqual(before);
});

test('改變視窗寬度後，標示仍在原本的小節', async ({ page }) => {
  await open(page);
  await loop(page, 1, 1);
  const before = await boxOf(page, '.at-cursor-bar');
  await page.setViewportSize({ width: 1024, height: 900 });
  // 重新排版時標示會換成新的元素，讀到舊元素就重試；第 1 小節變寬才表示新的排版已完成
  await expect(async () => {
    const [range, bar] = await Promise.all(
      ['.at-selection > *', '.at-cursor-bar'].map((selector) => page.locator(selector).first().boundingBox()),
    );
    expect(Math.abs(bar!.width - before.width)).toBeGreaterThan(5);
    expect(Math.abs(range!.x + range!.width - bar!.x - bar!.width)).toBeLessThan(8);
    expect(Math.abs(range!.y - bar!.y)).toBeLessThan(2);
  }).toPass();
});

test('音色檔載入完成前設定的循環，播放時有效', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/soundfont/*', async (route) => {
    await held;
    await route.continue();
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByRole('region', { name: '樂譜' }).getByText('Em', { exact: true }).first()).toBeVisible();
  await skipCountIn(page);
  await loop(page, 2, 2);
  release();
  await expect(playButton(page)).toBeEnabled();
  await playButton(page).click();
  await expect(highlight(page)).toHaveCount(1);
  await page.waitForTimeout(500);
  // 80 BPM 的一小節是 3 秒：7 秒後仍在第 2 小節，而且還在播放
  expect(await watchBars(page, 7000)).toEqual({ bars: 1, returns: 0 });
  await expect(page.getByRole('button', { name: '暫停' })).toBeVisible();
});
