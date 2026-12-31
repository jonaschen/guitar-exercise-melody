import { expect, test, type Page } from '@playwright/test';
import { listen, loudest, SILENCE } from './audio';
import { skipCountIn } from './controls';

const PARTS = ['旋律', '和弦', '鼓', '節拍器'] as const;
type Part = (typeof PARTS)[number];

const playButton = (page: Page) => page.getByRole('button', { name: '播放' });
const pauseButton = (page: Page) => page.getByRole('button', { name: '暫停' });
const cursorX = async (page: Page) => (await page.locator('.at-cursor-beat').boundingBox())!.x;

test.beforeEach(async ({ page }) => {
  await listen(page);
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await skipCountIn(page);
});

/** 只留下指定的聲部，並等前一刻的尾音結束。 */
async function only(page: Page, ...audible: Part[]) {
  for (const part of PARTS) {
    await page.getByRole('checkbox', { name: part, exact: true }).setChecked(audible.includes(part));
  }
  await page.waitForTimeout(400);
}
/** 關掉重音，量測從哪一拍開始都得到相同的音量。 */
const sameLoudnessEveryBeat = (page: Page) => page.getByRole('checkbox', { name: '第 1 拍重音' }).uncheck();
const setVolume = (page: Page, part: Part, percent: number) =>
  page.getByRole('slider', { name: `${part}音量` }).fill(String(percent));

test('播放中可各自靜音，立即生效，全部靜音就沒有聲音', async ({ page }) => {
  await page.getByRole('radio', { name: '8 小節' }).check();
  await page.keyboard.press('n');
  await expect(page.getByRole('heading', { level: 2 })).toContainText('8 小節');
  await expect(playButton(page)).toBeEnabled();
  await playButton(page).click();
  await expect(pauseButton(page)).toBeVisible();
  for (const part of PARTS) {
    await only(page, part);
    expect(await loudest(page), part).toBeGreaterThan(SILENCE * 5);
  }
  await only(page);
  expect(await loudest(page)).toBeLessThan(SILENCE);
  await expect(pauseButton(page)).toBeVisible();
});

test('播放中調整音量立即生效', async ({ page }) => {
  await only(page, '節拍器');
  await sameLoudnessEveryBeat(page);
  const full = await loudest(page, 1600, () => playButton(page).click());
  await setVolume(page, '節拍器', 30);
  await page.waitForTimeout(300);
  expect((await loudest(page)) / full).toBeCloseTo(0.3, 1);

  await only(page, '鼓');
  const drums = await loudest(page, 2400);
  await setVolume(page, '鼓', 30);
  await page.waitForTimeout(400);
  expect((await loudest(page, 2400)) / drums).toBeLessThan(0.6);
});

test('靜音旋律時，譜與游標不受影響', async ({ page }) => {
  const drawing = () => page.getByRole('region', { name: '樂譜' }).locator('svg').evaluateAll((parts) => parts.map((part) => part.outerHTML).join(''));
  await expect(page.getByRole('region', { name: '樂譜' }).locator('svg')).toHaveCount(2); // 和弦圖與一行譜都畫完
  const before = await drawing();
  await page.getByRole('checkbox', { name: '旋律', exact: true }).uncheck();
  expect(await drawing()).toBe(before);
  const start = await cursorX(page);
  await playButton(page).click();
  await expect.poll(() => cursorX(page), { intervals: [100] }).toBeGreaterThan(start + 100);
});

test('產生新曲後保留靜音與音量', async ({ page }) => {
  await only(page, '節拍器');
  await sameLoudnessEveryBeat(page);
  const full = await loudest(page, 1600, () => playButton(page).click());
  await setVolume(page, '節拍器', 30);
  await page.keyboard.press('n');
  await expect(playButton(page)).toBeEnabled();
  await expect(page.getByRole('checkbox', { name: '旋律', exact: true })).not.toBeChecked();
  await expect(page.getByRole('slider', { name: '節拍器音量' })).toHaveValue('30');

  await playButton(page).click();
  await expect(pauseButton(page)).toBeVisible();
  expect((await loudest(page)) / full).toBeCloseTo(0.3, 1); // 其他聲部仍靜音，節拍器仍是 30%
  await only(page);
  expect(await loudest(page)).toBeLessThan(SILENCE);
});

test('音量都是 100% 時，旋律比和弦大聲', async ({ page }) => {
  await only(page, '旋律');
  const melody = await loudest(page, 3000, () => playButton(page).click());
  await page.getByRole('button', { name: '停止' }).click();
  await only(page, '和弦');
  const chords = await loudest(page, 3000, () => playButton(page).click());
  expect(melody / chords).toBeGreaterThan(1.15);
});
