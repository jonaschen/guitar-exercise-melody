/** 深色適合晚上練習，淺色像紙本樂譜。 */
export type Theme = 'dark' | 'light';

export const DEFAULT_THEME: Theme = 'dark';

/** 會跟著換配色的對象，例如樂譜與網頁。 */
export interface Themed {
  setTheme(theme: Theme): void;
}

export interface ThemeStorage {
  /** 沒有存過時是 null */
  load(): Theme | null;
  save(theme: Theme): void;
}

/** 記住配色，換的時候一起通知每個對象。 */
export class ThemeSwitch {
  readonly #targets: readonly Themed[];
  readonly #storage: ThemeStorage;
  #theme: Theme;

  constructor(targets: readonly Themed[], storage: ThemeStorage) {
    this.#targets = targets;
    this.#storage = storage;
    this.#theme = storage.load() ?? DEFAULT_THEME;
    this.#apply();
  }

  get theme(): Theme {
    return this.#theme;
  }

  choose(theme: Theme): void {
    this.#theme = theme;
    this.#storage.save(theme);
    this.#apply();
  }

  #apply(): void {
    this.#targets.forEach((target) => target.setTheme(this.#theme));
  }
}
