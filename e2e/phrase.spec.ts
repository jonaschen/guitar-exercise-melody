import { expect, test, type Page } from '@playwright/test';
import { cursorAtStart, skipCountIn } from './controls';

const title = (page: Page) => page.getByRole('heading', { level: 2 });
const score = (page: Page) => page.getByRole('region', { name: '樂譜' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const cursorX = (page: Page) => page.locator('.at-cursor-beat').evaluate((cursor) => cursor.getBoundingClientRect().x);

/** 四分 1、八分 3 3、四分 5、三連音 5 6 7：一小節。 */
async function enter(page: Page) {
  await page.getByText('我的段落', { exact: true }).click();
  const add = async (value: string, ...degrees: string[]) => {
    await page.getByRole('radio', { name: value, exact: true }).check();
    for (const degree of degrees) await button(page, degree).click();
  };
  await add('四分', '1');
  await add('八分', '3', '3');
  await add('四分', '5');
  await add('三連音', '5', '6', '7');
}

test('輸入自己的段落：邊輸入邊看譜，保存後重新開啟網頁還在，也能播放', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: 'D', exact: true }).check();
  await enter(page);
  await expect(title(page)).toHaveText('我的段落「未命名」・流行・D 大調・80 BPM・1 小節');
  await expect(score(page).getByText('D', { exact: true }).first()).toBeVisible();
  await page.getByRole('textbox', { name: '段落名稱' }).fill('副歌');
  await button(page, '保存').click();

  await page.reload();
  await expect(title(page)).toContainText('編號 77');
  await page.getByText('我的段落', { exact: true }).click();
  await button(page, '副歌').click();
  await expect(title(page)).toHaveText('我的段落「副歌」・流行・G 大調・80 BPM・1 小節');
  await expect(page.getByRole('list', { name: '輸入的音' }).getByRole('img')).toHaveCount(7);

  await skipCountIn(page);
  await cursorAtStart(page);
  const start = await cursorX(page);
  await expect(button(page, '播放')).toBeEnabled();
  await button(page, '播放').click();
  await expect.poll(() => cursorX(page)).toBeGreaterThan(start + 20);

  await button(page, '產生練習曲').click();
  await expect(title(page)).toContainText('編號');
});

test('參考自己的段落產生新曲，用相同的編號找得回來', async ({ page }) => {
  await page.goto('/');
  await enter(page);
  await page.getByRole('textbox', { name: '段落名稱' }).fill('副歌');
  await button(page, '保存').click();
  await page.getByRole('combobox', { name: '參考我的段落' }).selectOption('副歌');
  await page.getByRole('radio', { name: '節奏加旋律走向' }).check();
  await button(page, '產生練習曲').click();
  await expect(title(page)).toHaveText(/4 小節・參考「副歌」（節奏加旋律走向）・編號 \d+$/);
  const first = (await title(page).textContent())!;
  // 每小節 7 個音，各有一個數拍字幕；三連音的字幕只有這個節奏才有
  await expect(score(page).getByText('trip', { exact: true })).toHaveCount(4);

  await button(page, '產生練習曲').click();
  await expect(title(page)).not.toHaveText(first);
  await page.getByRole('textbox', { name: '曲子編號' }).fill(/編號 (\d+)/.exec(first)![1]!);
  await button(page, '找回這首').click();
  await expect(title(page)).toHaveText(first);
});
