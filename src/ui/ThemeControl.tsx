import { useState } from 'react';
import type { ThemeSwitch } from '../application/theme';

/** 按鈕寫的是按下去會換成哪一種。 */
export function ThemeControl({ themes }: { themes: ThemeSwitch }) {
  const [theme, setTheme] = useState(themes.theme);
  const other = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      onClick={() => {
        themes.choose(other);
        setTheme(other);
      }}
    >
      {other === 'light' ? '日間配色' : '夜間配色'}
    </button>
  );
}
