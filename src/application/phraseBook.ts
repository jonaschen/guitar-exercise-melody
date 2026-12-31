import { type Phrase, type PhraseNote } from '../domain/phrase';
import type { Unsubscribe } from './ports';

export { barsOf, isComplete, lengthOf, MAX_PHRASE_BARS, obstacleTo, withRests } from '../domain/phrase';
export { BAR_TICKS, TICKS_PER_QUARTER } from '../domain/time';

export interface PhraseStore {
  load(): Phrase[];
  /** 是否存成功 */
  save(phrases: readonly Phrase[]): boolean;
}

export interface PhraseBookState {
  phrases: readonly Phrase[];
  /** 最近一次沒能存進瀏覽器，關掉網頁後就會消失 */
  isUnsaved: boolean;
}

/** 使用者輸入過的段落。 */
export class PhraseBook {
  readonly #store: PhraseStore;
  readonly #listeners = new Set<() => void>();
  #state: PhraseBookState;

  constructor(store: PhraseStore) {
    this.#store = store;
    this.#state = { phrases: store.load(), isUnsaved: false };
  }

  /** 有 id 時覆蓋原本的段落，否則新增一段。 */
  save(name: string, notes: readonly PhraseNote[], id?: number): Phrase {
    const { phrases } = this.#state;
    const next = Math.max(0, ...phrases.map((phrase) => phrase.id)) + 1;
    const saved: Phrase = { id: id ?? next, name: name.trim() || `段落 ${id ?? next}`, notes };
    const isKnown = phrases.some((phrase) => phrase.id === id);
    this.#update(isKnown ? phrases.map((phrase) => (phrase.id === id ? saved : phrase)) : [...phrases, saved]);
    return saved;
  }

  remove(id: number): void {
    this.#update(this.#state.phrases.filter((phrase) => phrase.id !== id));
  }

  /** 狀態沒變時回傳同一個物件。 */
  getState(): PhraseBookState {
    return this.#state;
  }

  onStateChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #update(phrases: readonly Phrase[]): void {
    this.#state = { phrases, isUnsaved: !this.#store.save(phrases) };
    this.#listeners.forEach((listener) => listener());
  }
}
