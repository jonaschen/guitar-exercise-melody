import { expect, test, type Page } from '@playwright/test';
import { listen, longestSilence, record } from './audio';
import { cursorAtStart, skipCountIn } from './controls';

// 樂譜字型（SMuFL）的字元
const TREBLE_CLEF = '\u{E050}';
const TAB_CLEF = '\u{E06D}';

const score = (page: Page) => page.getByRole('region', { name: '樂譜' });
const notation = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true });

/** 旋律目前用哪幾種譜。和弦固定有一行六線譜，不算在內。 */
async function expectShown(page: Page, shown: { standard: boolean; numbered: boolean; tab: boolean }) {
  await expect(score(page).getByText(TREBLE_CLEF)).toHaveCount(shown.standard ? 1 : 0);
  await expect(score(page).getByText('1 = G', { exact: true })).toHaveCount(shown.numbered ? 1 : 0);
  await expect(score(page).getByText(TAB_CLEF)).toHaveCount(shown.tab ? 2 : 1);
}

test.beforeEach(async ({ page }) => {
  await listen(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: '播放' })).toBeEnabled();
});

test('旋律的五線譜、簡譜、六線譜可各自開關，換曲後保留', async ({ page }) => {
  await expectShown(page, { standard: true, numbered: true, tab: false });
  await notation(page, '六線譜').check();
  await expectShown(page, { standard: true, numbered: true, tab: true });
  await notation(page, '簡譜').uncheck();
  await expectShown(page, { standard: true, numbered: false, tab: true });
  await notation(page, '簡譜').check();
  await notation(page, '五線譜').uncheck();
  await expectShown(page, { standard: false, numbered: true, tab: true });
  await notation(page, '六線譜').uncheck();
  await expectShown(page, { standard: false, numbered: true, tab: false });
  await expect(notation(page, '簡譜')).toBeDisabled();
  await expect(score(page).getByText('&', { exact: true })).toHaveCount(1); // 數拍字幕仍在

  await page.getByRole('radio', { name: 'D', exact: true }).check();
  await page.keyboard.press('n');
  await expect(score(page).getByText('1 = D', { exact: true })).toBeVisible();
  await expect(score(page).getByText(TREBLE_CLEF)).toHaveCount(0);
});

test('播放中切換譜面，聲音不中斷，游標繼續前進，循環範圍不變', async ({ page }) => {
  await skipCountIn(page);
  await page.getByRole('button', { name: '循環' }).click();
  await expect(page.locator('.at-selection > *')).toHaveCount(1);
  await cursorAtStart(page);
  const cursor = page.locator('.at-cursor-beat');
  const start = (await cursor.boundingBox())!.x;
  await page.getByRole('button', { name: '播放' }).click();
  await expect.poll(async () => (await cursor.boundingBox())!.x, { intervals: [100] }).toBeGreaterThan(start + 50);
  const sounds = await record(page, 2500, async () => {
    await notation(page, '五線譜').uncheck();
    await expect(score(page).getByText(TREBLE_CLEF)).toHaveCount(0);
  });
  expect(longestSilence(sounds)).toBeLessThan(100);
  await expect(page.getByRole('button', { name: '暫停' })).toBeVisible();
  await expect.poll(async () => (await cursor.boundingBox())!.x, { intervals: [100] }).toBeGreaterThan(start + 200);
  await expect(page.locator('.at-selection > *')).toHaveCount(1);
});
