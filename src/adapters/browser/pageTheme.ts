import type { Theme, Themed, ThemeStorage } from '../../application/theme';

const STORAGE_KEY = 'guitar-exercise.theme';

/** 網頁的配色寫在 CSS，依 `<html data-theme>` 切換。 */
export const pageTheme: Themed = {
  setTheme(theme: Theme): void {
    document.documentElement.dataset['theme'] = theme;
  },
};

export const themeStorage: ThemeStorage = {
  load() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'dark' || saved === 'light' ? saved : null;
    } catch {
      return null; // 瀏覽器不允許存取
    }
  },
  save(theme) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // 存不了就只在這次有效
    }
  },
};
