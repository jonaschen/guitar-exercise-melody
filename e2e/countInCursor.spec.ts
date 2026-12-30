import { expect, test, type Page } from '@playwright/test';
import { cursorAtStart } from './controls';

const playButton = (page: Page) => page.getByRole('button', { name: '播放' });
const cursorX = async (page: Page) => (await page.locator('.at-cursor-beat').boundingBox())!.x;

/** 按下播放，回傳之後各個時間點（毫秒）的游標位置。 */
const traceFromPlay = (page: Page, times: number[]) =>
  page.evaluate(async (wanted) => {
    const button = [...document.querySelectorAll('button')].find(({ textContent }) => textContent === '播放')!;
    button.click();
    const start = performance.now();
    const xs: number[] = [];
    for (const time of wanted) {
      await new Promise((resolve) => setTimeout(resolve, start + time - performance.now()));
      xs.push(document.querySelector('.at-cursor-beat')!.getBoundingClientRect().x);
    }
    return xs;
  }, times);

test('譜還沒畫好就播放：數拍時游標停在曲首，之後和平常一樣前進', async ({ page }) => {
  // 繪譜在 worker 中進行，把它的回覆延後，就像電腦較慢時一樣
  await page.addInitScript(() => {
    type Listen = (type: string, listener: (event: MessageEvent<{ cmd?: string }>) => void) => void;
    const prototype = Worker.prototype as unknown as { addEventListener: Listen };
    prototype.addEventListener = new Proxy(prototype.addEventListener, {
      apply(listen, worker, [type, listener]: Parameters<Listen>) {
        const delayed: typeof listener = (event) => {
          if (event.data.cmd?.startsWith('alphaTab.')) setTimeout(() => listener.call(worker, event), 800);
          else listener.call(worker, event);
        };
        Reflect.apply(listen, worker, [type, delayed]);
      },
    });
  });
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  // 80 BPM，預備拍 3 秒
  const times = [1500, 2000, 2500, 3600, 4200, 4800];
  const early = await traceFromPlay(page, times);
  await page.getByRole('button', { name: '停止' }).click();
  await expect(playButton(page)).toBeVisible();
  await cursorAtStart(page);
  await page.waitForTimeout(300);

  const start = await cursorX(page);
  const usual = await traceFromPlay(page, times);
  expect(early.slice(0, 3)).toEqual([start, start, start]);
  expect(usual.slice(0, 3)).toEqual([start, start, start]);
  expect(usual[5]!).toBeGreaterThan(start + 40);
  // 一拍約 65 px；開始播放的時間差約 2 px，太早放行則會偏 14 px
  early.forEach((x, index) => expect(Math.abs(x - usual[index]!)).toBeLessThan(8));
});

test('數拍途中重新繪譜，游標仍停在原處，數完才前進', async ({ page }) => {
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await cursorAtStart(page);
  const start = await cursorX(page);
  const trace = traceFromPlay(page, [2000, 2700, 3600, 4400]);
  await page.waitForTimeout(700);
  await page.getByRole('combobox', { name: '數拍' }).selectOption('Takadimi');
  const [middle, late, moving, further] = await trace;
  expect([middle, late]).toEqual([start, start]);
  expect(moving!).toBeGreaterThan(start + 5);
  expect(further!).toBeGreaterThan(moving! + 20);

  // 數到一半暫停，被扣住的移動不會在暫停後發生
  await page.getByRole('button', { name: '停止' }).click();
  await playButton(page).click();
  await page.waitForTimeout(500);
  await page.getByRole('combobox', { name: '數拍' }).selectOption('關閉');
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: '暫停' }).click();
  await page.waitForTimeout(700);
  expect(Math.abs((await cursorX(page)) - start)).toBeLessThan(5);
});
