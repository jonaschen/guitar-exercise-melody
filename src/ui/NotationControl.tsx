import { useState } from 'react';
import { DEFAULT_NOTATIONS, type Notation } from '../application/notation';
import { NOTATION_LABELS } from './labels';

const NOTATIONS = Object.keys(NOTATION_LABELS) as Notation[];

/** 旋律要用哪幾種譜顯示，至少留一種。 */
export function NotationControl({ onChange }: { onChange: (shown: Notation[]) => void }) {
  const [shown, setShown] = useState(DEFAULT_NOTATIONS);
  const toggle = (notation: Notation) => {
    const next = NOTATIONS.filter((each) => shown.includes(each) !== (each === notation));
    setShown(next);
    onChange(next);
  };
  return (
    <div className="notations" role="group" aria-label="旋律譜">
      <span>旋律譜</span>
      {NOTATIONS.map((notation) => (
        <label key={notation} className="toggle">
          <input
            type="checkbox"
            checked={shown.includes(notation)}
            disabled={shown.length === 1 && shown.includes(notation)}
            onChange={() => toggle(notation)}
          />
          {NOTATION_LABELS[notation]}
        </label>
      ))}
      {shown.length === 1 && <span className="hint">至少顯示一種</span>}
    </div>
  );
}
