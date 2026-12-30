import { expect, test, type Page } from '@playwright/test';

const PARTS = ['旋律', '和弦', '鼓', '節拍器'] as const;
type Part = (typeof PARTS)[number];

const playButton = (page: Page) => page.getByRole('button', { name: '播放' });
const pauseButton = (page: Page) => page.getByRole('button', { name: '暫停' });
const cursorX = async (page: Page) => (await page.locator('.at-cursor-beat').boundingBox())!.x;

declare global {
  interface Window {
    heard: AnalyserNode[];
  }
}

test.beforeEach(async ({ page }) => {
  // 在送往喇叭的地方多接一個分析器，量測實際聽到的聲音
  await page.addInitScript(() => {
    window.heard = [];
    const prototype = AudioNode.prototype as unknown as { connect: (...args: unknown[]) => AudioNode };
    prototype.connect = new Proxy(prototype.connect, {
      apply(connect, node: AudioNode, args: unknown[]) {
        if (args[0] instanceof AudioDestinationNode) {
          const analyser = new AnalyserNode(node.context, { fftSize: 2048 });
          window.heard.push(analyser);
          Reflect.apply(connect, node, [analyser]);
        }
        return Reflect.apply(connect, node, args);
      },
    });
  });
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
});

/** 一段時間內聽到的最大振幅。 */
const loudest = (page: Page, milliseconds = 1600) =>
  page.evaluate(async (duration) => {
    const samples = new Float32Array(2048);
    let peak = 0;
    const start = performance.now();
    while (performance.now() - start < duration) {
      for (const analyser of window.heard) {
        analyser.getFloatTimeDomainData(samples);
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
      }
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return peak;
  }, milliseconds);

const SILENCE = 0.002;
/** 只留下指定的聲部，並等前一刻的尾音結束。 */
async function only(page: Page, ...audible: Part[]) {
  for (const part of PARTS) {
    await page.getByRole('checkbox', { name: part, exact: true }).setChecked(audible.includes(part));
  }
  await page.waitForTimeout(400);
}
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
  await playButton(page).click();
  const full = await loudest(page);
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
  await playButton(page).click();
  const full = await loudest(page);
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
