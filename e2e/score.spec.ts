import { expect, test, type Page } from '@playwright/test';

const TREBLE_CLEF = '\u{E050}';

const score = (page: Page) => page.getByRole('region', { name: '樂譜' });
const text = (page: Page, content: string) => score(page).getByText(content, { exact: true });

test('每個和弦有一張和弦圖，轉換處也標示名稱', async ({ page }) => {
  await page.goto('/');
  for (const symbol of ['G', 'D', 'Em', 'C']) {
    await expect(text(page, symbol)).toHaveCount(2); // 和弦圖一次、轉換處一次
  }
});

test('音軌名稱是中文，不顯示調弦說明', async ({ page }) => {
  await page.goto('/');
  await expect(text(page, '旋律').first()).toBeVisible();
  await expect(text(page, '和弦').first()).toBeVisible();
  await expect(score(page).getByText(/Melody|Chords|Tuning/)).toHaveCount(0);
});

/** 樂譜超出畫面或所在區域右側多少像素。 */
const overflow = (page: Page) =>
  score(page).evaluate((region) => {
    const edge = Math.min(region.getBoundingClientRect().right, document.documentElement.clientWidth);
    const ends = [...region.querySelectorAll('svg')].map((part) => part.getBoundingClientRect().right);
    const page = document.documentElement;
    return Math.max(0, Math.max(...ends) - edge, page.scrollWidth - page.clientWidth);
  });

for (const width of [1024, 1440]) {
  test(`${width} px 寬時，8 小節的譜不需水平捲動`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await page.getByRole('radio', { name: '8 小節' }).check();
    await page.getByRole('button', { name: '產生練習曲' }).click();
    await expect(text(page, TREBLE_CLEF).nth(1)).toBeVisible(); // 排到第二行，代表已換成 8 小節
    expect(await overflow(page)).toBeLessThan(1);
  });
}

test('縮小視窗後，譜會重新排版，不需水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto('/');
  await expect(text(page, 'Em').first()).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 800 });
  await expect.poll(() => overflow(page)).toBeLessThan(1);
});
