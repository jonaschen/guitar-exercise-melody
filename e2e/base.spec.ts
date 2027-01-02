import { expect, test, type Page } from '@playwright/test';

const EXAMPLES = '.agents/skills/guitar-exercise-base/examples';
const title = (page: Page) => page.getByRole('heading', { level: 2 });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function openImport(page: Page) {
  await page.getByText('我的段落', { exact: true }).click();
  await page.getByText('匯入基底', { exact: true }).click();
}

test('匯入技能寫好的基底，產生不同難度與長度的練習曲；重新開啟網頁還在', async ({ page }) => {
  await page.goto('/');
  await openImport(page);
  await page.getByLabel('選擇檔案').setInputFiles(`${EXAMPLES}/warm-evening.json`);
  await expect(title(page)).toHaveText('我的段落「傍晚散步」・流行・G 大調・72 BPM・8 小節');
  await expect(page.getByRole('status', { name: '匯入結果' })).toContainText('已匯入「傍晚散步」');

  await page.reload();
  await page.getByRole('combobox', { name: '參考我的段落' }).selectOption('傍晚散步');
  await button(page, '產生練習曲').click();
  await expect(title(page)).toHaveText(/流行・初階・色彩和弦・G 大調・72 BPM・8 小節・參考「傍晚散步」（保留旋律）・編號 \d+$/);
  await expect(page.getByRole('region', { name: '樂譜' }).getByText('Gadd9', { exact: true }).first()).toBeVisible();

  await page.getByRole('radio', { name: '中階' }).check();
  await page.getByRole('radio', { name: '16 小節' }).check();
  await page.getByRole('radio', { name: 'D', exact: true }).check();
  await button(page, '產生練習曲').click();
  await expect(title(page)).toHaveText(/流行・中階・色彩和弦・D 大調・72 BPM・16 小節・參考「傍晚散步」（保留旋律）・編號 \d+$/);
  await expect(button(page, '播放')).toBeEnabled();
});

test('連同 AI 的說明一起貼上也能匯入；另一個分頁馬上看得到，兩邊都不會遺失', async ({ page, context }) => {
  const other = await context.newPage();
  await other.goto('/');
  await page.goto('/');
  const base = (name: string) =>
    `好的，這是基底：\n\`\`\`json\n{"format":"guitar-exercise-base","version":1,"name":"${name}","genre":"pop","key":"E","tempo":110,"accompaniment":"strum","bars":[{"chord":"Emaj7","melody":"5,:4, 3:4, 5:2"},{"chord":"B7","melody":"7:2 2:2"},],}\n\`\`\`\n請匯入。`;
  await openImport(page);
  await page.getByLabel('或貼上內容').fill(base('一'));
  await button(page, '匯入').click();
  await expect(title(page)).toHaveText('我的段落「一」・流行・E 大調・110 BPM・2 小節');

  const phrases = other.getByRole('combobox', { name: '參考我的段落' });
  await phrases.selectOption('一');
  await expect(other.getByRole('status', { name: '自動更改的設定' })).toContainText('110 BPM → 90 BPM');
  await button(other, '產生練習曲').click();
  await expect(title(other)).toContainText('參考「一」（保留旋律）');
  await openImport(other);
  await other.getByLabel('或貼上內容').fill(base('二'));
  await button(other, '匯入').click();
  await expect(page.getByRole('combobox', { name: '參考我的段落' }).getByRole('option')).toHaveText(['不參考', '一', '二']);
});

test('貼上有問題的內容時說明原因，不會匯入', async ({ page }) => {
  await page.goto('/');
  await openImport(page);
  await page.getByLabel('或貼上內容').fill('{"format":"guitar-exercise-base","version":1,"name":"x","genre":"pop","key":"G","tempo":80,"accompaniment":"strum","bars":[{"chord":"G","melody":"1:2 3:4"}]}');
  await button(page, '匯入').click();
  await expect(page.getByRole('alert')).toContainText('第 1 小節：只有 3 拍，要剛好 4 拍');
  await expect(page.getByRole('list', { name: '已保存的段落' })).toHaveCount(0);
});
