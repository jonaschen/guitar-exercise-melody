import { useId } from 'react';
import { barsOf } from '../application/phraseBook';
import type { Likeness } from '../domain/exercise';
import type { Phrase } from '../domain/phrase';
import { ChoiceGroup } from './ChoiceGroup';
import { LIKENESS_LABELS } from './labels';

interface ReferenceControlProps {
  phrases: readonly Phrase[];
  /** 沒有時不參考任何段落 */
  chosen: Phrase | undefined;
  likeness: Likeness;
  /** 新曲的長度，用來提醒段落比較長 */
  barCount: number;
  onChoose: (id: number | null) => void;
  onLikenessChange: (likeness: Likeness) => void;
}

const NONE = '';
const LIKENESSES = Object.keys(LIKENESS_LABELS) as Likeness[];

/** 選一個自己的段落，讓新曲用它的節奏。 */
export function ReferenceControl({ phrases, chosen, likeness, barCount, onChoose, onLikenessChange }: ReferenceControlProps) {
  const id = useId();
  return (
    <div className="reference">
      <label htmlFor={id}>參考我的段落</label>
      <select
        id={id}
        value={chosen?.id ?? NONE}
        onChange={({ target }) => onChoose(target.value === NONE ? null : Number(target.value))}
      >
        <option value={NONE}>不參考</option>
        {phrases.map((phrase) => (
          <option key={phrase.id} value={phrase.id}>
            {phrase.name}
          </option>
        ))}
      </select>
      {chosen && (
        <ChoiceGroup legend="旋律" options={LIKENESSES} value={likeness} labelOf={(each) => LIKENESS_LABELS[each]} onChange={onLikenessChange} />
      )}
      {chosen && barsOf(chosen.notes).length > barCount && (
        <p className="hint">
          只用到段落的前 {likeness === 'melody' ? `${barCount - 1} 小節，再接原本的結尾` : `${barCount} 小節`}。
        </p>
      )}
      {chosen && likeness === 'melody' && <p className="hint">初階會化簡節奏，中階的音較多。重複的部分會變奏。</p>}
    </div>
  );
}
