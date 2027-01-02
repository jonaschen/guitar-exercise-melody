import { afterEach, describe, expect, it, vi } from 'vitest';
import { pageTheme, themeStorage } from './pageTheme';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('網頁的配色', () => {
  it('標在 html 上，由 CSS 換色', () => {
    pageTheme.setTheme('light');
    expect(document.documentElement.dataset['theme']).toBe('light');
  });

  it('存了之後讀得回來；沒存過或內容不明時是 null', () => {
    expect(themeStorage.load()).toBeNull();
    themeStorage.save('light');
    expect(themeStorage.load()).toBe('light');
    localStorage.setItem(localStorage.key(0)!, 'pink');
    expect(themeStorage.load()).toBeNull();
  });

  it('瀏覽器不允許存取時不出錯', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied'); });
    expect(themeStorage.load()).toBeNull();
    expect(() => themeStorage.save('dark')).not.toThrow();
  });
});
