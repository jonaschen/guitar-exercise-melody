import { describe, expect, it, vi } from 'vitest';
import { ThemeSwitch, type Theme } from './theme';

function setUp(saved: Theme | null) {
  const score = { setTheme: vi.fn() };
  const page = { setTheme: vi.fn() };
  const save = vi.fn();
  return { score, page, save, themes: new ThemeSwitch([score, page], { load: () => saved, save }) };
}

describe('ThemeSwitch', () => {
  it('第一次使用是深色，之後沿用上次的選擇；一開始就套用', () => {
    expect(setUp(null).score.setTheme.mock.calls).toEqual([['dark']]);
    const { themes, page, save } = setUp('light');
    expect(themes.theme).toBe('light');
    expect(page.setTheme.mock.calls).toEqual([['light']]);
    expect(save).not.toHaveBeenCalled();
  });

  it('換配色時通知每個對象並存起來', () => {
    const { themes, score, page, save } = setUp(null);
    themes.choose('light');
    expect(themes.theme).toBe('light');
    for (const { setTheme } of [score, page]) expect(setTheme).toHaveBeenLastCalledWith('light');
    expect(save.mock.calls).toEqual([['light']]);
  });
});
