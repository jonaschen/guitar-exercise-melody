import { expect, test, type Page } from '@playwright/test';
import { cursorAtStart, skipCountIn } from './controls';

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

/** 頻繁取樣：曲子只有 12 秒，間隔太長可能錯過。 */
const expectCursorPast = (page: Page, x: number) =>
  expect.poll(() => cursorX(page), { intervals: [100] }).toBeGreaterThan(x);

test('顯示旋律的五線譜與簡譜、和弦的六線譜與和弦名稱', async ({ page }) => {
  const musicFont = page.waitForResponse(/Bravura\.\w+$/);
  await page.goto('/');
  expect((await musicFont).ok()).toBe(true);

  for (const chord of ['G', 'D', 'Em', 'C']) {
    await expect(score(page).getByText(chord, { exact: true }).first()).toBeVisible();
  }
  // 一共兩行；每行的旋律有五線譜與簡譜，和弦只有六線譜；鼓軌不顯示
  await expect(score(page).getByText('1 = G', { exact: true })).toBeVisible();
  await expect(score(page).getByText(TREBLE_CLEF)).toHaveCount(2);
  await expect(score(page).getByText(TAB_CLEF)).toHaveCount(2);
  await expect(score(page).getByText(PERCUSSION_CLEF)).toHaveCount(0);
});

test('播放後游標前進，暫停後停住，再播放會從那一拍繼續', async ({ page }) => {
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await skipCountIn(page);
  await cursorAtStart(page);
  const start = await cursorX(page);
  await playButton(page).click();

  // 聲音停頓時，游標動畫仍會多跑最多一拍（約 37 px），所以只移動一兩拍不能證明真的在播放。
  // 100 px 超過兩拍：游標走到這裡時，聲音必定已過第 1 拍。
  await expectCursorPast(page, start + 100);

  // 暫停會退到當下那一拍的開頭，不會退回曲首
  await pauseButton(page).click();
  await expect(playButton(page)).toBeVisible();
  await page.waitForTimeout(300); // 等游標移到那一拍
  const paused = await cursorX(page);
  expect(paused).toBeGreaterThan(start);
  await page.waitForTimeout(1000); // 80 BPM 的一拍是 750 ms，沒停住的話一定會移動
  expect(await cursorX(page)).toBe(paused);

  await playButton(page).click();
  await expectCursorPast(page, paused);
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

test('停止後回到曲首', async ({ page }) => {
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await skipCountIn(page);
  await cursorAtStart(page);
  const start = await cursorX(page);
  await playButton(page).click();
  await expectCursorPast(page, start + 100);
  await page.getByRole('button', { name: '停止' }).click();
  await expect(playButton(page)).toBeVisible();
  await expect.poll(() => cursorX(page)).toBe(start);
});

test('空白鍵可播放與暫停，用滑鼠產生新曲之後也一樣', async ({ page }) => {
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  const summary = page.getByRole('heading', { level: 2 });
  await page.getByRole('radio', { name: 'D', exact: true }).check();
  await page.getByRole('button', { name: '產生練習曲' }).click();
  await expect(summary).toContainText('D 大調');
  await page.getByRole('radio', { name: 'A', exact: true }).check();
  await page.getByRole('button', { name: '產生練習曲' }).hover();
  await page.mouse.down();
  await page.mouse.up();
  await expect(summary).toContainText('A 大調');

  await page.getByRole('radio', { name: 'G', exact: true }).check(); // 若誤觸產生鈕，標題會變成 G
  await page.getByRole('button', { name: '產生練習曲' }).focus();
  await page.keyboard.press('Space');
  await expect(pauseButton(page)).toBeVisible();
  await page.keyboard.press('Space');
  await expect(playButton(page)).toBeVisible();
  await expect(summary).toContainText('A 大調');
});

test('播放中調速立即生效，不會中斷', async ({ page }) => {
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await skipCountIn(page);
  const speed = page.getByRole('slider', { name: '播放速度' });
  await speed.fill('50');
  await cursorAtStart(page);
  const start = await cursorX(page);
  await playButton(page).click();
  /** 游標再走過約 2.6 拍所花的時間。 */
  const timeUntil = async (x: number) => {
    const from = Date.now();
    await expectCursorPast(page, x);
    return Date.now() - from;
  };
  const slow = await timeUntil(start + 100); // 50% 約 4 秒
  await speed.fill('120');
  const fast = await timeUntil(start + 200); // 120% 約 1.7 秒
  await expect(pauseButton(page)).toBeVisible();
  expect(fast).toBeLessThan(slow * 0.75);
});

/** 游標所在那一行，在播放列以下、視窗以內的比例；1 是完整可見。 */
const visibleShare = (page: Page) =>
  page.evaluate(() => {
    const line = document.querySelector('.at-cursor-bar')!.getBoundingClientRect();
    const bar = document.querySelector('.playback-bar')!.getBoundingClientRect();
    return (Math.min(line.bottom, innerHeight) - Math.max(line.top, bar.bottom)) / line.height;
  });
/** 游標所在那一行在整份頁面上的位置，不受捲動影響。 */
const lineTop = (page: Page) =>
  page.evaluate(() => document.querySelector('.at-cursor-bar')!.getBoundingClientRect().top + scrollY);
const scrollTop = (page: Page) => page.evaluate(() => scrollY);

/** 等畫面停止捲動：連續 200 ms 位置不變。 */
const scrollSettled = (page: Page) =>
  expect
    .poll(async () => {
      const before = await scrollTop(page);
      await page.waitForTimeout(200);
      return (await scrollTop(page)) - before;
    })
    .toBe(0);

/** 開啟一首排成三行的曲子並以最快速度播放，回傳第一行的位置。 */
async function playThreeLines(page: Page, height: number) {
  await page.setViewportSize({ width: 1024, height });
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await page.getByRole('radio', { name: '8 小節' }).check();
  await page.getByRole('slider', { name: '速度', exact: true }).fill('90');
  await page.getByRole('textbox', { name: '曲子編號' }).fill('5');
  await page.keyboard.press('Enter');
  // 離畫面太遠的行還不會畫出來，所以看譜的總高度：一行約 300 px，加上和弦圖約 100 px
  await expect.poll(async () => (await score(page).boundingBox())!.height).toBeGreaterThan(900);
  await page.getByRole('slider', { name: '播放速度' }).fill('120');
  await skipCountIn(page);
  await playButton(page).click();
  await expect.poll(() => visibleShare(page)).toBeGreaterThan(0.99);
  return lineTop(page);
}

/** 等游標走到第幾行（由 0 起算）；一行約 300 px 高。 */
const expectLine = (page: Page, first: number, index: number) =>
  expect.poll(async () => Math.round(((await lineTop(page)) - first) / 300), { intervals: [100] }).toBe(index);

test('游標換行時自動捲動；暫停與自己捲動時畫面不動；停止後回到第一行', async ({ page }) => {
  const first = await playThreeLines(page, 560);
  for (const line of [1, 2]) {
    await expectLine(page, first, line);
    await expect.poll(() => visibleShare(page), { intervals: [50] }).toBeGreaterThan(0.99);
  }
  await expect(pauseButton(page)).toBeInViewport({ ratio: 1 });

  // 自己捲回上面看，暫停也不會把畫面拉走。先等平滑捲動停下，否則剩下的距離會加在後面
  await scrollSettled(page);
  await page.evaluate(() => scrollTo({ top: 200, behavior: 'instant' }));
  await pauseButton(page).click();
  await expect(playButton(page)).toBeVisible();
  await page.waitForTimeout(700); // 若會捲動，這段時間足夠捲完
  expect(await scrollTop(page)).toBe(200);

  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await page.getByRole('button', { name: '停止' }).click();
  await expectLine(page, first, 0);
  await expect.poll(() => visibleShare(page)).toBeGreaterThan(0.99);
});

test('循環範圍在後面幾行時，停止後停在範圍的起點，不會捲回第一行', async ({ page }) => {
  const first = await playThreeLines(page, 560);
  await page.getByRole('combobox', { name: '循環起點' }).selectOption('8');
  await page.getByRole('button', { name: '循環', exact: true }).click();
  await expectLine(page, first, 3);
  await scrollSettled(page);
  await page.getByRole('button', { name: '停止' }).click();
  await expect(playButton(page)).toBeVisible();
  await scrollSettled(page);
  await expectLine(page, first, 3);
  expect(await visibleShare(page)).toBeGreaterThan(0.99);
});

for (const height of [560, 768]) {
  test(`視窗高 ${height} px，自然播完後回到第一行`, async ({ page }) => {
    const first = await playThreeLines(page, height);
    await expectLine(page, first, 2);
    await expect(playButton(page)).toBeVisible();
    await expectLine(page, first, 0);
    await expect.poll(() => visibleShare(page)).toBeGreaterThan(0.99);
  });
}

test('用鍵盤移到播放列時，畫面不會捲動', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 560 });
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await page.evaluate(() => scrollTo({ top: 300, behavior: 'instant' }));
  const before = await scrollTop(page);
  expect(before).toBeGreaterThan(100);
  await page.getByRole('button', { name: '停止' }).focus();
  await page.waitForTimeout(700);
  expect(await scrollTop(page)).toBe(before);
});
