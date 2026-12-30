import { expect, test, type Page } from '@playwright/test';
import { listen, loudest, SILENCE } from './audio';
import { cursorAtStart, skipCountIn } from './controls';

const playButton = (page: Page) => page.getByRole('button', { name: '播放' });
const pauseButton = (page: Page) => page.getByRole('button', { name: '暫停' });
const mode = (page: Page) => page.getByRole('combobox', { name: '節拍器' });
const metronome = (page: Page) => page.getByRole('checkbox', { name: '節拍器', exact: true });
const cursorX = async (page: Page) => (await page.locator('.at-cursor-beat').boundingBox())!.x;

/** 一段時間內聽到幾聲：每次由安靜變大聲算一聲。 */
const countSounds = (page: Page, milliseconds: number) =>
  page.evaluate(async ({ duration, silence }) => {
    const samples = new Float32Array(2048); // 約 46 ms；節拍聲不到 15 ms，取太短會漏掉
    let count = 0;
    let quietSince = 0;
    const start = performance.now();
    while (performance.now() - start < duration) {
      let peak = 0;
      for (const analyser of window.heard) {
        analyser.getFloatTimeDomainData(samples);
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
      }
      const now = performance.now();
      if (peak > silence) {
        if (now - quietSince > 60) count++;
        quietSince = now;
      }
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    return count;
  }, { duration: milliseconds, silence: SILENCE });

test.beforeEach(async ({ page }) => {
  await listen(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await cursorAtStart(page);
  await skipCountIn(page);
  await page.getByRole('button', { name: '循環', exact: true }).click(); // 有足夠時間量測
});
async function onlyMetronome(page: Page) {
  for (const part of ['旋律', '和弦', '鼓']) await page.getByRole('checkbox', { name: part, exact: true }).uncheck();
  await metronome(page).check();
}

test('播放中切換模式，聽到的次數跟著改變，音量維持不變', async ({ page }) => {
  await onlyMetronome(page);
  await page.getByRole('slider', { name: '節拍器音量' }).fill('50');
  await page.getByRole('checkbox', { name: '第 1 拍重音' }).uncheck();
  await playButton(page).click();
  await page.waitForTimeout(500);
  const volume = await loudest(page);
  // 80 BPM，6 秒是 8 拍；量測的起點不固定，所以可能差一聲
  for (const [name, count] of [['每拍', 8], ['八分細分', 16], ['只響 2、4', 4]] as const) {
    await mode(page).selectOption(name);
    await page.waitForTimeout(500);
    expect(Math.abs((await countSounds(page, 6000)) - count), name).toBeLessThanOrEqual(1);
  }
  expect((await loudest(page, 3200)) / volume).toBeCloseTo(1, 1);
  await expect(pauseButton(page)).toBeVisible();
});

test('節拍器靜音時，換任何模式都完全無聲', async ({ page }) => {
  await onlyMetronome(page);
  await metronome(page).uncheck();
  await playButton(page).click();
  for (const name of ['八分細分', '只響 2、4', '每拍']) {
    await mode(page).selectOption(name);
    expect(await loudest(page, 2000), name).toBeLessThan(SILENCE);
  }
  await expect(pauseButton(page)).toBeVisible();
});

test('播放中切換模式，從原處繼續，不會跳回曲首或重新數拍；快速連換也一樣', async ({ page }) => {
  await page.getByRole('checkbox', { name: '預備拍' }).check();
  const start = await cursorX(page);
  await playButton(page).click();
  await expect.poll(() => cursorX(page), { intervals: [100], timeout: 12_000 }).toBeGreaterThan(start + 200);
  const trace = page.evaluate(async () => {
    const xs: number[] = [];
    const from = performance.now();
    while (performance.now() - from < 3000) {
      xs.push(document.querySelector('.at-cursor-beat')!.getBoundingClientRect().x);
      await new Promise(requestAnimationFrame);
    }
    return xs;
  });
  await mode(page).selectOption('八分細分');
  await page.getByRole('checkbox', { name: '第 1 拍重音' }).uncheck();
  await mode(page).selectOption('只響 2、4');
  const xs = await trace;
  expect(Math.min(...xs)).toBeGreaterThan(start + 150); // 最多退回目前這一拍的開頭
  expect(xs.at(-1)!).toBeGreaterThan(xs[0]! + 100); // 3 秒約前進 150；重新數拍的話最多滑到下一拍
  await expect(pauseButton(page)).toBeVisible();
});

test('暫停與停止時切換模式，不會開始播放，位置不變', async ({ page }) => {
  const start = await cursorX(page);
  await mode(page).selectOption('只響 2、4');
  await page.waitForTimeout(500);
  await expect(playButton(page)).toBeEnabled();
  expect(await cursorX(page)).toBe(start);

  await playButton(page).click();
  await expect.poll(() => cursorX(page), { intervals: [100] }).toBeGreaterThan(start + 150);
  await pauseButton(page).click();
  await page.waitForTimeout(400);
  const paused = await cursorX(page);
  await mode(page).selectOption('八分細分');
  await page.waitForTimeout(500);
  await expect(playButton(page)).toBeEnabled();
  expect(await cursorX(page)).toBe(paused);
});

test('切換模式不影響循環範圍，換曲後保留模式', async ({ page }) => {
  await onlyMetronome(page);
  await mode(page).selectOption('只響 2、4');
  await expect(page.locator('.at-selection > *')).toHaveCount(1);
  await page.keyboard.press('n');
  await expect(page.getByRole('heading', { level: 2 })).not.toContainText('編號 77');
  await expect(playButton(page)).toBeEnabled();
  await page.getByRole('button', { name: '循環', exact: true }).click();
  await playButton(page).click();
  await page.waitForTimeout(300);
  expect(Math.abs((await countSounds(page, 6000)) - 4)).toBeLessThanOrEqual(1);
});

test('數拍途中切換模式，會重新數完再開始', async ({ page }) => {
  await page.getByRole('checkbox', { name: '預備拍' }).check();
  const start = await cursorX(page);
  await playButton(page).click();
  await page.waitForTimeout(1500); // 3 秒的預備拍數到一半
  await mode(page).selectOption('八分細分');
  await page.waitForTimeout(2200);
  expect(await cursorX(page)).toBe(start);
  await expect.poll(() => cursorX(page)).toBeGreaterThan(start + 20);
});

test('從反拍開始時退回整拍再數，數拍時游標不動', async ({ page }) => {
  await page.getByRole('checkbox', { name: '預備拍' }).check();
  // 編號 77 的旋律：第 1 小節 4 個四分音符，第 2 小節是二分、兩個八分、四分。
  // 點譜會跳到那個音，所以由左往右點，直到第 7 個音，也就是第 2 小節第 3 拍的反拍
  const cursor = (await page.locator('.at-cursor-beat').boundingBox())!;
  const notes = [cursor.x];
  for (let x = cursor.x + 10; notes.length < 7; x += 8) {
    await page.mouse.click(x, cursor.y + cursor.height / 2);
    await page.waitForTimeout(80);
    const now = await cursorX(page);
    if (now > notes.at(-1)! + 1) notes.push(now);
  }
  const [beat, offbeat] = [notes[5]!, notes[6]!];
  expect(await cursorX(page)).toBe(offbeat);

  await playButton(page).click();
  await expect.poll(() => cursorX(page), { timeout: 1000 }).toBe(beat);
  // 從第 3 拍開始要數 6 拍，共 4.5 秒
  await page.waitForTimeout(3000);
  expect(await cursorX(page)).toBe(beat);
  await expect.poll(() => cursorX(page)).toBeGreaterThan(beat + 5);
});
