import { useState } from 'react';
import type { BarRange } from '../application/ports';

interface Song {
  bars: readonly unknown[];
}

interface LoopControlProps {
  exercise: Song;
  /** null 表示清除循環。換曲時不會呼叫，因為播放器會自己清除。 */
  onChange: (range: BarRange | null) => void;
}

interface Choice extends BarRange {
  exercise: Song;
  isLooping: boolean;
}

/** 選擇循環的起訖小節。選擇只屬於目前這首，換曲後從頭開始。 */
export function LoopControl({ exercise, onChange }: LoopControlProps) {
  const wholeSong: Choice = { exercise, first: 1, last: exercise.bars.length, isLooping: false };
  const [saved, setSaved] = useState(wholeSong);
  const choice = saved.exercise === exercise ? saved : wholeSong;
  const { first, last, isLooping } = choice;

  const update = (changed: Partial<Choice>) => {
    const next = { ...choice, ...changed };
    setSaved(next);
    if (next.isLooping) onChange({ first: next.first, last: next.last });
    else if (isLooping) onChange(null);
  };
  const bars = exercise.bars.map((_, index) => index + 1);
  const picker = (label: string, value: number, pick: (bar: number) => Partial<Choice>) => (
    <select aria-label={label} value={value} onChange={(event) => update(pick(Number(event.target.value)))}>
      {bars.map((bar) => (
        <option key={bar}>{bar}</option>
      ))}
    </select>
  );

  return (
    <div className="loop-control" role="group" aria-label="循環">
      <span>第</span>
      {picker('循環起點', first, (bar) => ({ first: bar, last: Math.max(bar, last) }))}
      <span>到</span>
      {picker('循環終點', last, (bar) => ({ last: bar, first: Math.min(bar, first) }))}
      <span>小節</span>
      <button type="button" onClick={() => update({ isLooping: !isLooping })}>
        {isLooping ? '清除循環' : '循環'}
      </button>
    </div>
  );
}
