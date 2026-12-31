import { expect, test, type Page } from '@playwright/test';
import { cursorAtStart, skipCountIn } from './controls';

const playButton = (page: Page) => page.getByRole('button', { name: '播放' });
const labels = (page: Page, text: string) => page.locator('.at-surface').getByText(text, { exact: true });

async function openIntermediate(page: Page, genre: string, seed: string) {
  await page.goto('/');
  await expect(playButton(page)).toBeEnabled();
  await page.getByRole('radio', { name: genre }).check();
  await page.getByRole('radio', { name: '中階' }).check();
  await page.getByRole('textbox', { name: '曲子編號' }).fill(seed);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(new RegExp(`^${genre}・中階.*編號 ${seed}$`));
  await cursorAtStart(page);
}

/** 播放，並確認游標前進。 */
async function playAndFollow(page: Page) {
  await skipCountIn(page);
  const cursor = page.locator('.at-cursor-beat');
  const start = (await cursor.boundingBox())!.x;
  await playButton(page).click();
  await expect.poll(async () => (await cursor.boundingBox())!.x).toBeGreaterThan(start + 150);
}

test('流行、中階：看得到十六分音符的數拍，並能播放', async ({ page }) => {
  await openIntermediate(page, '流行', '0');
  for (const text of ['e', 'a']) await expect(labels(page, text).first()).toBeVisible();
  await playAndFollow(page);
});

test('爵士、中階：看得到三連音的數拍，並能以搖擺播放', async ({ page }) => {
  await openIntermediate(page, '爵士', '0');
  for (const text of ['trip', 'let']) await expect(labels(page, text).first()).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '自動' })).toBeChecked();
  await playAndFollow(page);
});

test('中階最快 140 BPM，換回初階時降到 90', async ({ page }) => {
  await page.goto('/');
  const tempo = page.getByRole('slider', { name: '速度', exact: true });
  await page.getByRole('radio', { name: '中階' }).check();
  await tempo.fill('140');
  await page.getByRole('button', { name: '產生練習曲' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText('中階・G 大調・140 BPM');
  await page.getByRole('radio', { name: '初階' }).check();
  await expect(tempo).toHaveValue('90');
});
