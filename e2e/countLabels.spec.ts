import { expect, test, type Page } from '@playwright/test';
import { listen, SILENCE } from './audio';
import { skipCountIn } from './controls';

const playButton = (page: Page) => page.getByRole('button', { name: '播放' });
const pauseButton = (page: Page) => page.getByRole('button', { name: '暫停' });
const counting = (page: Page) => page.getByRole('combobox', { name: '數拍' });
const label = (page: Page, text: string) => page.locator('.at-surface').getByText(text, { exact: true });
const cursorX = async (page: Page) => (await page.locator('.at-cursor-beat').boundingBox())!.x;

test.beforeEach(async ({ page }) => {
  await listen(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await expect(label(page, '&')).toHaveCount(1);
});

test('字幕與休止符的括號都看得到，可換數法與關閉', async ({ page }) => {
  // 編號 10 的第 1、3 小節第 4 拍是休止符
  await page.getByRole('textbox', { name: '曲子編號' }).fill('10');
  await page.keyboard.press('Enter');
  await expect(label(page, '(4)')).toHaveCount(2);
  await expect(label(page, '(4)').first()).toBeInViewport({ ratio: 1 });
  await expect(label(page, '&')).toHaveCount(5);

  // 相鄰的字幕不重疊，讀得出來
  const boxes = await page.locator('.at-surface text').evaluateAll((all) =>
    all
      .filter(({ textContent }) => /^(\(4\)|&)$/.test(textContent))
      .map((element) => element.getBoundingClientRect())
      .map(({ left, right }) => ({ left, right }))
      .sort((a, b) => a.left - b.left),
  );
  boxes.slice(1).forEach(({ left }, index) => expect(left).toBeGreaterThan(boxes[index]!.right));

  await counting(page).selectOption('Takadimi');
  await expect(label(page, '(Ta)')).toHaveCount(2);
  await expect(label(page, 'di')).toHaveCount(5);
  await expect(label(page, '&')).toHaveCount(0);

  await counting(page).selectOption('關閉');
  await expect(label(page, 'Ta')).toHaveCount(0);
  await expect(label(page, '(Ta)')).toHaveCount(0);

  // 換曲後維持關閉
  await page.keyboard.press('n');
  await expect(page.getByRole('heading', { level: 2 })).not.toContainText('編號 10');
  await expect(playButton(page)).toBeEnabled();
  await page.waitForTimeout(500);
  await expect(label(page, '&')).toHaveCount(0);
});

test('播放中換數法，聲音不中斷，游標繼續前進', async ({ page }) => {
  await skipCountIn(page);
  for (const part of ['旋律', '鼓']) await page.getByRole('checkbox', { name: part, exact: true }).uncheck();
  const start = await cursorX(page);
  await playButton(page).click();
  await expect.poll(() => cursorX(page), { intervals: [100] }).toBeGreaterThan(start + 80);
  // 和弦每兩拍刷一次並持續發聲；重新載入播放資料的話，聲音會斷掉
  const trace = page.evaluate(async (silence) => {
    const samples = new Float32Array(2048);
    const xs: number[] = [];
    let quiet = 0;
    const from = performance.now();
    while (performance.now() - from < 2500) {
      let peak = 0;
      for (const analyser of window.heard) {
        analyser.getFloatTimeDomainData(samples);
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
      }
      if (peak < silence) quiet++;
      const cursor = document.querySelector('.at-cursor-beat');
      if (cursor) xs.push(cursor.getBoundingClientRect().x);
      await new Promise((resolve) => setTimeout(resolve, 15));
    }
    return { quiet, xs };
  }, SILENCE);
  await counting(page).selectOption('Takadimi');
  const { quiet, xs } = await trace;
  await expect(label(page, 'di')).toHaveCount(1);
  expect(quiet).toBe(0);
  expect(Math.min(...xs)).toBeGreaterThan(start + 40);
  expect(xs.at(-1)!).toBeGreaterThan(xs[0]! + 80);
  await expect(pauseButton(page)).toBeVisible();
});

test('換數法後，循環範圍、位置與捲動都不變', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 560 });
  await page.getByRole('combobox', { name: '循環起點' }).selectOption('2');
  await page.getByRole('button', { name: '循環', exact: true }).click();
  await expect(page.locator('.at-selection > *')).toHaveCount(2); // 第 2–4 小節在這個寬度跨兩行
  await page.waitForTimeout(500);
  const before = { x: await cursorX(page), scroll: await page.evaluate(() => scrollY) };
  await counting(page).selectOption('Takadimi');
  await expect(label(page, 'di')).toHaveCount(1);
  await page.waitForTimeout(300);
  await expect(page.locator('.at-selection > *')).toHaveCount(2);
  expect(Math.abs((await cursorX(page)) - before.x)).toBeLessThan(5);
  expect(await page.evaluate(() => scrollY)).toBe(before.scroll);
});
