import { useEffect, useId, useRef, useState } from 'react';
import { SWING_RATIO } from '../application/practice';

/** 停止拖曳多久後才套用。每次套用播放都會停頓一下，所以拖曳途中不套用。 */
const SETTLE_MILLISECONDS = 250;

interface SwingControlProps {
  initial: number;
  onChange: (ratio: number) => void;
}

export function SwingControl({ initial, onChange }: SwingControlProps) {
  const [ratio, setRatio] = useState(initial);
  const waiting = useRef<{ timer: ReturnType<typeof setTimeout>; apply: () => void } | null>(null);
  const id = useId();

  const settle = () => {
    if (!waiting.current) return;
    clearTimeout(waiting.current.timer);
    const { apply } = waiting.current;
    waiting.current = null;
    apply();
  };
  // 離開畫面時（例如換成直拍的曲風），還沒套用的數值也要記住
  useEffect(() => settle, []);

  const change = (next: number) => {
    setRatio(next);
    if (waiting.current) clearTimeout(waiting.current.timer);
    waiting.current = { timer: setTimeout(settle, SETTLE_MILLISECONDS), apply: () => onChange(next) };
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
      <output htmlFor={id}>{ratio.toFixed(1)}：1</output>
    </div>
  );
}
