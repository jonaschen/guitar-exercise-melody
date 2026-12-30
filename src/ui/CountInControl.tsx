import { useState } from 'react';
import { COUNT_IN_AT_START } from '../application/ports';

/** 按下播放後先數一小節，讓練習者有時間準備。 */
export function CountInControl({ onChange }: { onChange: (enabled: boolean) => void }) {
  const [isEnabled, setIsEnabled] = useState(COUNT_IN_AT_START);
  return (
    <label className="count-in">
      <input
        type="checkbox"
        checked={isEnabled}
        onChange={(event) => {
          setIsEnabled(event.target.checked);
          onChange(event.target.checked);
        }}
      />
      預備拍
    </label>
  );
}
