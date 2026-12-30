import { useId, useState } from 'react';
import { DEFAULT_COUNT_STYLE, type CountStyle } from '../application/countGuide';
import { COUNT_STYLE_LABELS } from './labels';

const STYLES = Object.keys(COUNT_STYLE_LABELS) as CountStyle[];

/** 譜上的數拍字幕要用哪一種數法。 */
export function CountStyleControl({ onChange }: { onChange: (style: CountStyle) => void }) {
  const [style, setStyle] = useState(DEFAULT_COUNT_STYLE);
  const id = useId();
  return (
    <div className="count-style">
      <label htmlFor={id}>數拍</label>
      <select
        id={id}
        value={style}
        onChange={(event) => {
          const next = event.target.value as CountStyle;
          setStyle(next);
          onChange(next);
        }}
      >
        {STYLES.map((option) => (
          <option key={option} value={option}>
            {COUNT_STYLE_LABELS[option]}
          </option>
        ))}
      </select>
    </div>
  );
}
