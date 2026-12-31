import type { PhraseNote } from '../domain/phrase';

const OCTAVES = { [-1]: 'low', 0: '', 1: 'high' } as const; // 數字下方或上方的點，由樣式畫出
const SIGNS = { [-1]: '♭', 0: '', 1: '♯' } as const;

/** 用簡譜的寫法顯示一個音：底線是八分與十六分，橫線是延長的拍子。 */
export function PhraseNoteText({ note: { value, pitch }, label }: { note: PhraseNote; label: string }) {
  const held = value.base === 1 ? 3 : value.base === 2 ? (value.dotted ? 2 : 1) : 0;
  return (
    <span className={`phrase-note base-${value.base}`} role="img" aria-label={label}>
      {pitch && SIGNS[pitch.alter]}
      <span className={`digit ${pitch ? OCTAVES[pitch.octave] : ''}`}>
        {pitch ? pitch.degree : '0'}
        {value.dotted && value.base > 2 && '·'}
      </span>
      {value.triplet && <sup>3</sup>}
      {' –'.repeat(held)}
    </span>
  );
}
