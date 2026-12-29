import { expect, test } from '@playwright/test';

test('開啟網站，沒有錯誤', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: '吉他練習曲產生器' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('可以看到第三方授權聲明，也打得開授權全文', async ({ page, request }) => {
  await page.goto('/');
  await page.getByText('第三方授權').click();

  // 授權全文與字型、音色檔、程式一起發布。要檢查內容，
  // 因為找不到檔案時預覽伺服器會回傳首頁，狀態碼仍是 200。
  for (const [name, text] of [
    ['GeneralUser GS License v2.0', 'GeneralUser GS v2'],
    ['SIL OFL 1.1', 'SIL OPEN FONT LICENSE Version 1.1'],
    ['MIT', 'Copyright (c) Meta Platforms'],
  ] as const) {
    const link = page.getByRole('link', { name, exact: true });
    await expect(link).toBeVisible();
    const response = await request.get((await link.getAttribute('href'))!);
    expect(await response.text()).toContain(text);
  }

  await expect(page.getByRole('link', { name: 'MPL-2.0', exact: true })).toBeVisible();
});
