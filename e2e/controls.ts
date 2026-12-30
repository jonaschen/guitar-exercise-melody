import type { Page } from '@playwright/test';

/** 關掉預備拍，按下播放就從第一拍開始，方便計時。 */
export const skipCountIn = (page: Page) => page.getByRole('checkbox', { name: '預備拍' }).uncheck();
