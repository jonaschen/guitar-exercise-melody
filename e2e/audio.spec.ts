import { expect, test, type Page } from '@playwright/test';
import { countSounds, listen, loudest, record } from './audio';

const press = (page: Page, name: string) => page.getByRole('button', { name }).click();
/** 按下播放，接著讓網頁停頓，正好蓋過第一聲重音。 */
const playWhileBusy = (page: Page, milliseconds: number) =>
  page.evaluate((duration) => {
    [...document.querySelectorAll('button')].find(({ textContent }) => textContent === '播放')!.click();
    setTimeout(() => {
      const start = performance.now();
      while (performance.now() - start < duration);
    }, 10);
  }, milliseconds);

/** 這裡測的是量測工具本身：其他測試的音量比例都靠它。 */
test('網頁停頓 200 毫秒時，仍量得到每一聲與第一聲重音', async ({ page }) => {
  await listen(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: '播放' })).toBeEnabled();
  for (const part of ['旋律', '和弦', '鼓']) await page.getByRole('checkbox', { name: part, exact: true }).uncheck();

  const usual = await loudest(page, 2000, () => press(page, '播放'));
  await press(page, '停止');
  for (let round = 0; round < 3; round++) {
    const sounds = await record(page, 2000, () => playWhileBusy(page, 200));
    await press(page, '停止');
    expect(countSounds(sounds)).toBe(3); // 80 BPM，2 秒內是第 1、2、3 拍
    expect(Math.max(...sounds.map(({ peak }) => peak)) / usual).toBeCloseTo(1, 1);
  }
});
