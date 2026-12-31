import { expect, test, type Page } from '@playwright/test';
import { listen, SILENCE } from './audio';
import { cursorAtStart, skipCountIn } from './controls';

const playButton = (page: Page) => page.getByRole('button', { name: '播放' });
const auto = (page: Page) => page.getByRole('checkbox', { name: '自動' });
const speed = (page: Page) => page.getByRole('slider', { name: '播放速度' });
const swing = (page: Page) => page.getByRole('slider', { name: '搖擺率' });

async function recall(page: Page, seed: string) {
  await page.getByRole('textbox', { name: '曲子編號' }).fill(seed);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(new RegExp(`^藍調.*編號 ${seed}$`));
  await expect(playButton(page)).toBeEnabled();
  await page.waitForTimeout(500); // 譜畫完
}

/** 開啟一首藍調，只留下八分細分的節拍器，方便量測每個正拍與反拍。 */
async function openBlues(page: Page) {
  await listen(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await page.getByRole('radio', { name: '藍調' }).check();
  await page.getByRole('radio', { name: 'E', exact: true }).check();
  await recall(page, '1'); // 前三小節有五個反拍的音
  await skipCountIn(page);
  for (const part of ['旋律', '和弦', '鼓']) await page.getByRole('checkbox', { name: part, exact: true }).uncheck();
  await page.getByRole('checkbox', { name: '節拍器', exact: true }).check();
  await page.getByRole('combobox', { name: '節拍器' }).selectOption('八分細分');
  await cursorAtStart(page);
}

interface Follow {
  /** 節拍聲的時間，秒 */
  sounds: number[];
  /** 游標到達譜上每個字幕的時間，秒 */
  arrivals: { label: string; time: number }[];
}

/** 記錄一段時間的聲音與游標，兩者用同一個時鐘。 */
const follow = (page: Page, milliseconds: number): Promise<Follow> =>
  page.evaluate(
    async ([duration, silence]) => {
      const { top } = document.querySelector('.at-cursor-bar')!.getBoundingClientRect();
      const labels = [...document.querySelectorAll('.at-surface text')]
        .filter(({ textContent }) => /^[1-4&]$/.test(textContent))
        .map((element) => ({ label: element.textContent, box: element.getBoundingClientRect() }))
        .filter(({ box }) => box.x > 400 && box.y > top + 40 && box.y < top + 90) // 第一行譜的字幕，不含和弦圖、小節編號與簡譜
        .sort((a, b) => a.box.x - b.box.x)
        .map(({ label, box }) => ({ label, x: box.x }));
      const offset = labels[0]!.x - document.querySelector('.at-cursor-beat')!.getBoundingClientRect().x;
      const trace: { time: number; x: number }[] = [];
      const until = performance.now() + duration;
      while (performance.now() < until) {
        trace.push({
          time: performance.now() / 1000,
          x: document.querySelector('.at-cursor-beat')!.getBoundingClientRect().x + (window.labelOffset ??= offset),
        });
        await new Promise(requestAnimationFrame);
      }
      const clock = performance.now() / 1000 - window.speaker!.currentTime;
      const loud = window.heard.filter(({ peak }) => peak > silence).map(({ time }) => time + clock);
      const sounds = loud.filter((time, index) => index === 0 || time - loud[index - 1]! > 0.06);
      const arrivals = labels.flatMap(({ label, x }) => {
        const index = trace.findIndex((point) => point.x >= x - 1);
        return index >= 0 ? [{ label, time: trace[index]!.time }] : [];
      });
      return { sounds: sounds.filter((time) => time >= trace[0]!.time), arrivals };
    },
    [milliseconds, SILENCE] as const,
  );

declare global {
  interface Window {
    labelOffset?: number;
  }
}

const median = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)]!;

/**
 * 反拍比正拍多晚到幾毫秒：先算游標比同一拍的聲音晚多久，再相減，喇叭輸出的固定延遲就抵銷了。
 * 聲音依長短分辨：後面隔得久的是正拍，隔得短的是反拍。
 */
function offbeatLag({ sounds, arrivals }: Follow, since = 0): number {
  const gaps = sounds.slice(1).map((time, index) => time - sounds[index]!);
  const lags = (isOffbeat: boolean) => {
    const heard = sounds.filter((_, index) => index < gaps.length && gaps[index]! < 0.375 === isOffbeat);
    const seen = arrivals.filter(({ label, time }) => (label === '&') === isOffbeat && time > sounds[0]! + since);
    expect(seen.length).toBeGreaterThanOrEqual(2);
    return seen.map(({ time }) => heard.map((sound) => time - sound).reduce((a, b) => (Math.abs(a) < Math.abs(b) ? a : b)));
  };
  return (median(lags(true)) - median(lags(false))) * 1000;
}

/** 相鄰兩聲的間隔，取整到 10 毫秒。 */
const gapsOf = (sounds: number[]) => sounds.slice(1).map((time, index) => Math.round((time - sounds[index]!) * 100) * 10);

test('手動設為 3.5 時，反拍的聲音往後移，游標也一起到', async ({ page }) => {
  await openBlues(page);
  await swing(page).fill('3.5'); // 自動是 3.0
  await page.waitForTimeout(800); // 套用並重新繪譜
  // 換曲後，新的曲子一載入就用目前的搖擺率
  await recall(page, '4');
  await recall(page, '1');
  const recording = follow(page, 8500);
  await playButton(page).click();
  const result = await recording;
  // 80 BPM 一拍 750 毫秒，3.5:1 是 583 與 167
  for (const [index, gap] of gapsOf(result.sounds).slice(0, 10).entries()) {
    expect(Math.abs(gap - (index % 2 === 0 ? 583 : 167))).toBeLessThan(15);
  }
  expect(Math.abs(offbeatLag(result))).toBeLessThan(40);
});

test('播放途中改搖擺率，從原處繼續，之後游標仍和反拍一起到', async ({ page }) => {
  await openBlues(page);
  await swing(page).fill('1');
  await page.waitForTimeout(800);
  const recording = follow(page, 11_000);
  await playButton(page).click();
  await page.waitForTimeout(2000);
  await swing(page).fill('3');
  const result = await recording;
  const gaps = gapsOf(result.sounds);
  expect(Math.abs(gaps[0]! - 375)).toBeLessThan(25);
  expect(gaps.slice(-6).filter((gap) => Math.abs(gap - 562.5) < 25)).toHaveLength(3);
  expect(gaps.slice(-6).filter((gap) => Math.abs(gap - 187.5) < 25)).toHaveLength(3);
  // 沒有跳回曲首：11 秒是 14 拍，途中只停頓一下
  expect(result.sounds.length).toBeGreaterThan(24);
  expect(Math.abs(offbeatLag(result, 3.5))).toBeLessThan(40);
});

test('停在反拍的音時改搖擺率，仍停在同一個音', async ({ page }) => {
  await openBlues(page);
  const label = page.locator('.at-surface').getByText('&', { exact: true }).first();
  await expect(label).toBeVisible();
  const offbeat = (await label.boundingBox())!;
  await page.mouse.click(offbeat.x + 2, offbeat.y + 45);
  const cursor = page.locator('.at-cursor-beat');
  await expect.poll(async () => Math.abs((await cursor.boundingBox())!.x - offbeat.x)).toBeLessThan(8);
  const { x } = (await cursor.boundingBox())!;
  for (const ratio of ['3.5', '1', '2']) {
    await swing(page).fill(ratio);
    await page.waitForTimeout(800);
    expect((await cursor.boundingBox())!.x, ratio).toBeCloseTo(x, 0);
  }
  await expect(playButton(page)).toBeVisible();
});

test('自動時，改播放速度會重新計算搖擺率', async ({ page }) => {
  await openBlues(page);
  await page.getByRole('slider', { name: '速度', exact: true }).fill('90');
  await recall(page, '4');
  const ratio = page.locator('.swing output');
  await expect(ratio).toHaveText('3.0：1');
  const recording = follow(page, 11_000);
  await playButton(page).click();
  await page.waitForTimeout(1500);
  await speed(page).fill('120'); // 108 BPM
  await expect(ratio).toHaveText('2.8：1');
  const { sounds } = await recording;
  const gaps = sounds.slice(-13).slice(1).map((time, index) => time - sounds.slice(-13)[index]!);
  const total = (isLong: boolean) => gaps.filter((gap) => gap > 0.275 === isLong).reduce((a, b) => a + b, 0);
  expect(total(true) / total(false)).toBeGreaterThan(2.7);
  expect(total(true) / total(false)).toBeLessThan(2.9);
});

test('改播放速度但搖擺率不變時，播放不停頓', async ({ page }) => {
  await openBlues(page);
  const recording = follow(page, 6000);
  await playButton(page).click();
  await page.waitForTimeout(2000);
  await speed(page).fill('95'); // 76 BPM，仍是 3.0
  const gaps = gapsOf((await recording).sounds);
  expect(gaps.length).toBeGreaterThan(10);
  // 長音由 562 變 592 毫秒，短音由 187 變 197 毫秒。重新載入會多出約 90 毫秒，就會有間隔不在這兩段
  const unexpected = gaps.filter((gap) => !(gap >= 540 && gap <= 610) && !(gap >= 170 && gap <= 215));
  expect(unexpected).toEqual([]);
});

test('只有搖擺的曲風有搖擺率；換曲後保留', async ({ page }) => {
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await expect(swing(page)).toHaveCount(0);
  const generate = async (genre: string) => {
    await page.getByRole('radio', { name: genre }).check();
    await page.getByRole('button', { name: '產生練習曲' }).click();
    await expect(page.getByRole('heading', { level: 2 })).toContainText(genre);
  };
  await generate('藍調');
  await expect(auto(page)).toBeChecked();
  await swing(page).fill('2.5');
  await generate('藍調');
  await expect(swing(page)).toHaveValue('2.5');
  await expect(auto(page)).not.toBeChecked();
  await generate('流行');
  await expect(swing(page)).toHaveCount(0);
  await generate('藍調');
  await expect(swing(page)).toHaveValue('2.5');
});
