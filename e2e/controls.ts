import { expect, type Page } from '@playwright/test';

/** 關掉預備拍，按下播放就從第一拍開始，方便計時。 */
export const skipCountIn = (page: Page) => page.getByRole('checkbox', { name: '預備拍' }).uncheck();

/** 譜畫好、游標移到曲首。在這之前就能按播放，但游標的位置還不能當作起點。 */
export const cursorAtStart = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() => {
        const cursor = document.querySelector('.at-cursor-beat');
        const surface = document.querySelector('.at-surface');
        return cursor && surface ? cursor.getBoundingClientRect().x - surface.getBoundingClientRect().x : 0;
      }),
    )
    .toBeGreaterThan(50);
