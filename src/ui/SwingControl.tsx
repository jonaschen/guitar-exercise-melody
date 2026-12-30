import { useId, useState } from 'react';
import { autoSwingRatio, SWING_RATIO, type SwingSetting } from '../application/practice';

interface SwingControlProps {
  initial: SwingSetting;
  /** 實際播放的 BPM，用來顯示自動的搖擺率 */
  tempo: number;
  onChange: (swing: SwingSetting) => void;
}

/** 至少一位小數，需要時兩位：3.0、2.75。 */
const ratioLabel = (ratio: number) => `${ratio.toFixed(2).replace(/0$/, '')}：1`;

export function SwingControl({ initial, tempo, onChange }: SwingControlProps) {
  const [swing, setSwing] = useState(initial);
  const id = useId();
  const ratio = swing === 'auto' ? autoSwingRatio(tempo) : swing;

  const change = (next: SwingSetting) => {
    setSwing(next);
    onChange(next);
  };

  return (
    <div className="swing">
      <label htmlFor={id}>搖擺率</label>
      <input
        id={id}
        type="range"
        min={SWING_RATIO.min}
        max={SWING_RATIO.max}
        step={SWING_RATIO.step}
        value={ratio}
        onChange={(event) => change(event.target.valueAsNumber)}
      />
      <output htmlFor={id}>{ratioLabel(ratio)}</output>
      <label className="toggle">
        <input
          type="checkbox"
          checked={swing === 'auto'}
          // 取消自動時由目前的數值開始調，取到滑桿的刻度
          onChange={(event) => change(event.target.checked ? 'auto' : Math.round(ratio * 10) / 10)}
        />
        自動
      </label>
    </div>
  );
}
