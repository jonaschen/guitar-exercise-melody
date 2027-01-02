import { useId, useState, useSyncExternalStore } from 'react';
import {
  BAR_TICKS, barsOf, isComplete, lengthOf, MAX_PHRASE_BARS, obstacleTo, TICKS_PER_QUARTER, withRests, type PhraseBook,
} from '../application/phraseBook';
import type { Phrase, PhraseNote, PhrasePitch } from '../domain/phrase';
import { BaseImport } from './BaseImport';
import { ChoiceGroup } from './ChoiceGroup';
import { ALTER_LABELS, NOTE_VALUES, OBSTACLE_LABELS, OCTAVE_LABELS, phraseNoteLabel, type NoteValueId } from './phraseLabels';
import { PhraseNoteText } from './PhraseNoteText';

interface PhrasePanelProps {
  book: PhraseBook;
  /** 把段落顯示成譜，可以播放 */
  onShow: (phrase: Phrase) => void;
}

interface Draft {
  /** 正在修改的段落；新的段落沒有 */
  id?: number;
  name: string;
  notes: readonly PhraseNote[];
  isChanged: boolean;
  /** 基底才有；小節數改變後就不再使用 */
  backing?: Phrase['backing'];
}

const EMPTY: Draft = { name: '', notes: [], isChanged: false };
const DEGREES = [1, 2, 3, 4, 5, 6, 7] as const;
const VALUE_IDS = Object.keys(NOTE_VALUES) as NoteValueId[];
const OCTAVES = [-1, 0, 1] as const;
const ALTERS = [0, 1, -1] as const;

/** 輸入自己的段落：先選時值，再一個一個點音。每點一次，譜就跟著更新。 */
export function PhrasePanel({ book, onShow }: PhrasePanelProps) {
  const { phrases, isUnsaved } = useSyncExternalStore(
    (listener) => book.onStateChange(listener),
    () => book.getState(),
  );
  const [draft, setDraft] = useState(EMPTY);
  const [valueId, setValueId] = useState<NoteValueId>('quarter');
  const [octave, setOctave] = useState<PhrasePitch['octave']>(0);
  const [alter, setAlter] = useState<PhrasePitch['alter']>(0);
  const nameId = useId();
  const { value } = NOTE_VALUES[valueId];
  const { notes } = draft;
  const obstacle = obstacleTo(notes, value);
  const left = (BAR_TICKS - (lengthOf(notes) % BAR_TICKS)) % BAR_TICKS;

  const show = ({ id, name, notes: shown, backing }: Omit<Draft, 'isChanged'>) => {
    if (!shown.some(({ pitch }) => pitch)) return;
    const filled = withRests(shown);
    const fits = backing?.chords.length === barsOf(filled).length;
    onShow({ id: id ?? 0, name: name.trim() || '未命名', notes: filled, ...(fits && backing && { backing }) });
  };
  const write = (next: readonly PhraseNote[]) => {
    const changed = { ...draft, notes: next, isChanged: true };
    setDraft(changed);
    show(changed);
  };
  const add = (degree: PhrasePitch['degree'] | null) => {
    write([...notes, { value, pitch: degree && { degree, alter, octave } }]);
    setAlter(0); // 升降只用在這一個音
  };
  const mayDiscard = () => !draft.isChanged || notes.length === 0 || window.confirm('目前的段落還沒保存，要放棄嗎？');
  const open = (phrase: Phrase) => {
    if (!mayDiscard()) return;
    setDraft({ ...phrase, isChanged: false });
    show(phrase);
  };
  const remove = ({ id, name }: Phrase) => {
    if (!window.confirm(`要刪除「${name}」嗎？`)) return;
    book.remove(id);
    // 內容還留在畫面上，之後保存時算新的一段
    if (draft.id === id) setDraft({ name: draft.name, notes, isChanged: true });
  };

  return (
    <details className="phrase-panel">
      <summary>我的段落</summary>
      {phrases.length > 0 && (
        <ul className="phrase-list" aria-label="已保存的段落">
          {phrases.map((phrase) => (
            <li key={phrase.id}>
              <button type="button" aria-pressed={phrase.id === draft.id} onClick={() => open(phrase)}>
                {phrase.name}
                {phrase.backing && <small>（基底）</small>}
              </button>
              <button type="button" className="small" aria-label={`刪除 ${phrase.name}`} onClick={() => remove(phrase)}>
                刪除
              </button>
            </li>
          ))}
        </ul>
      )}
      <BaseImport book={book} onImported={open} />
      {isUnsaved && <p role="alert">瀏覽器沒有存下段落，關掉這個網頁後就會消失。請檢查是否為無痕視窗。</p>}

      <ol className="phrase-bars" aria-label="輸入的音">
        {barsOf(notes).map((bar, index) => (
          <li key={index}>
            {bar.map((note, place) => (
              <PhraseNoteText key={place} note={note} label={phraseNoteLabel(note)} />
            ))}
          </li>
        ))}
      </ol>
      <p className="hint" role="status" aria-label="輸入進度">
        {notes.length === 0
          ? '先選時值，再點 1–7 或休止，一個一個加上去。調、速度與伴奏用設定面板目前的選擇。'
          : left > 0
            ? `第 ${barsOf(notes).length} 小節還差 ${beats(left)} 拍，補滿才能保存。`
            : `${barsOf(notes).length} 小節，已填滿。`}
      </p>

      <ChoiceGroup legend="時值" options={VALUE_IDS} value={valueId} labelOf={(id) => NOTE_VALUES[id].label} onChange={setValueId} />
      <div className="phrase-row">
        <ChoiceGroup legend="八度" options={OCTAVES} value={octave} labelOf={(option) => OCTAVE_LABELS[option]} onChange={setOctave} />
        <ChoiceGroup legend="升降" options={ALTERS} value={alter} labelOf={(option) => ALTER_LABELS[option]} onChange={setAlter} />
      </div>
      <div className="phrase-row" role="group" aria-label="加上音">
        {DEGREES.map((degree) => (
          <button key={degree} type="button" className="small" disabled={obstacle !== null} onClick={() => add(degree)}>
            {degree}
          </button>
        ))}
        <button type="button" className="small" disabled={obstacle !== null} onClick={() => add(null)}>
          休止
        </button>
        <button type="button" disabled={notes.length === 0} onClick={() => write(notes.slice(0, -1))}>
          刪除上一個
        </button>
      </div>
      {obstacle && <p className="hint">{obstacle === 'phraseFull' ? `一段最多 ${MAX_PHRASE_BARS} 小節。` : OBSTACLE_LABELS[obstacle]}</p>}

      <form
        className="phrase-row"
        aria-label="保存段落"
        onSubmit={(event) => {
          event.preventDefault();
          setDraft({ ...book.save(draft.name, notes, draft.id), isChanged: false });
        }}
      >
        <label htmlFor={nameId}>段落名稱</label>
        <input
          id={nameId}
          type="text"
          autoComplete="off"
          maxLength={30}
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value, isChanged: true })}
        />
        <button type="submit" disabled={!isComplete(notes)}>
          保存
        </button>
        <button type="button" disabled={notes.length === 0} onClick={() => show(draft)}>
          顯示成譜
        </button>
        <button type="button" onClick={() => mayDiscard() && setDraft(EMPTY)}>
          新的一段
        </button>
      </form>
    </details>
  );
}

/** 三連音的拍數除不盡，取到小數兩位。 */
const beats = (ticks: number) => Math.round((ticks / TICKS_PER_QUARTER) * 100) / 100;
