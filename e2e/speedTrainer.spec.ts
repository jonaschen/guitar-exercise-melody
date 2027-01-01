import { expect, test, type Page } from '@playwright/test';
import { skipCountIn } from './controls';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const trainer = (page: Page) => page.getByRole('group', { name: '漸進升速' });
const choose = (page: Page, name: string, option: string) => page.getByRole('combobox', { name }).selectOption(option);

/** 循環第 1 小節，由 88 加到 96 BPM，每輪加 4；一輪約 2.6 秒。 */
async function train(page: Page) {
  await page.goto('/');
  await expect(button(page, '播放')).toBeEnabled();
  await skipCountIn(page);
  await choose(page, '循環終點', '1');
  await trainer(page).getByRole('checkbox').check();
  await expect(trainer(page).getByRole('status')).toContainText('請先按「循環」');
  await button(page, '循環').click();
  await choose(page, '目標速度', '96');
  await choose(page, '起始速度', '88');
  await choose(page, '每幾輪', '1');
  await expect(trainer(page).getByRole('status')).toHaveText('目前 88 BPM，再 1 輪升到 92 BPM。');
}

/** 播放並記下每個速度出現的時間（毫秒）。 */
async function watch(page: Page) {
  await button(page, '播放').click();
  const seen: [string, number][] = [];
  const start = Date.now();
  while (Date.now() - start < 9000) {
    const text = (await page.getByText(/^\d+%（/).textContent())!;
    if (seen.at(-1)?.[0] !== text) seen.push([text, Date.now() - start]);
    await page.waitForTimeout(50);
  }
  return seen;
}

for (const isUnrolled of [false, true]) {
  test(`每輪加快，到目標後停住${isUnrolled ? '；隨機靜音把循環展開後也一樣' : ''}`, async ({ page }) => {
    await train(page);
    if (isUnrolled) await page.getByRole('checkbox', { name: '隨機靜音' }).check();
    const seen = await watch(page);
    expect(seen.map(([text]) => text)).toEqual(['110%（88 BPM）', '115%（92 BPM）', '120%（96 BPM）']);
    // 第 1 輪 2.73 秒、第 2 輪 2.61 秒
    expect(Math.abs(seen[1]![1] - 2730)).toBeLessThan(700);
    expect(Math.abs(seen[2]![1] - seen[1]![1] - 2610)).toBeLessThan(400);
    await expect(trainer(page).getByRole('status')).toHaveText('已到目標 96 BPM。');

    await page.getByRole('slider', { name: '播放速度' }).fill('80');
    await expect(trainer(page).getByRole('checkbox')).not.toBeChecked();
  });
}
