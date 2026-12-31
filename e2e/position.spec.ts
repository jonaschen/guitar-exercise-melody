import { expect, test, type Page } from '@playwright/test';
import { cursorAtStart, skipCountIn } from './controls';

/** 第一行旋律六線譜上的格數，位置在和弦名稱的上方。 */
const melodyFrets = (page: Page) =>
  page.locator('.at-surface').evaluate((surface) => {
    const texts = [...surface.querySelectorAll('text')].map((element) => {
      const { x, y } = element.getBoundingClientRect();
      return { text: element.textContent, x, y };
    });
    const staff = texts.find(({ text }) => text === '旋律');
    const chords = staff && texts.find(({ text, y }) => text === 'G' && y > staff.y);
    if (!chords) return [];
    return texts
      .filter(({ text, x, y }) => /^\d+$/.test(text) && x > staff.x + 40 && y > staff.y - 20 && y < chords.y)
      .map(({ text }) => Number(text));
  });

test('選第 7 把位時，旋律的六線譜只有 7–10 格，並能播放', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: '播放' })).toBeEnabled();
  await page.getByRole('radio', { name: '中階' }).check();
  await page.getByRole('combobox', { name: '把位' }).selectOption('第 7 把位');
  await page.getByRole('combobox', { name: '數拍' }).selectOption('關閉'); // 譜上只留下格數
  await page.getByRole('checkbox', { name: '六線譜' }).check();
  await page.getByRole('checkbox', { name: '簡譜' }).uncheck(); // 簡譜的數字會和格數混在一起
  await page.getByRole('button', { name: '產生練習曲' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(/^流行・中階・第 7 把位・G 大調/);
  // 換曲後要一點時間才畫好，在那之前讀到的是舊譜或空白，所以重讀到符合為止
  await expect(async () => {
    const frets = await melodyFrets(page);
    expect(frets.length).toBeGreaterThan(8);
    expect(frets.filter((fret) => fret < 7 || fret > 10)).toEqual([]);
  }).toPass({ timeout: 10_000 });

  await cursorAtStart(page);
  await skipCountIn(page);
  const cursor = page.locator('.at-cursor-beat');
  const start = (await cursor.boundingBox())!.x;
  await page.getByRole('button', { name: '播放' }).click();
  await expect.poll(async () => (await cursor.boundingBox())!.x).toBeGreaterThan(start + 100);
});
