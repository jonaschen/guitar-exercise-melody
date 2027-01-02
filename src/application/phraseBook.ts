import { barsOf, type Phrase, type PhraseNote } from '../domain/phrase';
import type { Unsubscribe } from './ports';

export { barsOf, isComplete, lengthOf, MAX_PHRASE_BARS, obstacleTo, withRests } from '../domain/phrase';
export { BAR_TICKS, TICKS_PER_QUARTER } from '../domain/time';

export interface PhraseStore {
  load(): Phrase[];
  /** 是否存成功 */
  save(phrases: readonly Phrase[]): boolean;
  /** 別的分頁改了內容時通知 */
  onExternalChange?(listener: () => void): void;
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
    // 不跟著更新的話，這個分頁下次保存會蓋掉別的分頁剛匯入的
    store.onExternalChange?.(() => this.#show({ phrases: store.load(), isUnsaved: false }));
  }

  /** 有 id 時覆蓋原本的段落，否則新增一段。 */
  save(name: string, notes: readonly PhraseNote[], id?: number): Phrase {
    const { phrases } = this.#state;
    const next = Math.max(0, ...phrases.map((phrase) => phrase.id)) + 1;
    const known = phrases.find((phrase) => phrase.id === id);
    // 基底改了幾個音，和弦仍適用；小節數不同時就對不上了
    const backing = known?.backing?.chords.length === barsOf(notes).length ? known.backing : undefined;
    const saved: Phrase = { id: id ?? next, name: name.trim() || `段落 ${id ?? next}`, notes, ...(backing && { backing }) };
    this.#update(known ? phrases.map((phrase) => (phrase.id === id ? saved : phrase)) : [...phrases, saved]);
    return saved;
  }

  /** 名稱相同的基底。 */
  baseNamed(wanted: string): Phrase | undefined {
    return this.#state.phrases.find(({ name, backing }) => backing && name === wanted);
  }

  /** 加入匯入的基底。已有同名的基底時取代它；要兩首都留時，新的名稱後面加上數字。 */
  import(base: Omit<Phrase, 'id'>, keepsBoth = false): Phrase {
    const { phrases } = this.#state;
    const old = keepsBoth ? undefined : this.baseNamed(base.name);
    const saved: Phrase = { ...base, name: keepsBoth ? this.#freeName(base.name) : base.name, id: old?.id ?? Math.max(0, ...phrases.map(({ id }) => id)) + 1 };
    this.#update(old ? phrases.map((phrase) => (phrase === old ? saved : phrase)) : [...phrases, saved]);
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

  #freeName(name: string): string {
    const isUsed = (wanted: string) => this.#state.phrases.some((phrase) => phrase.name === wanted);
    let free = name;
    for (let number = 2; isUsed(free); number++) free = `${name} ${number}`;
    return free;
  }

  #update(phrases: readonly Phrase[]): void {
    this.#show({ phrases, isUnsaved: !this.#store.save(phrases) });
  }

  #show(state: PhraseBookState): void {
    this.#state = state;
    this.#listeners.forEach((listener) => listener());
  }
}
