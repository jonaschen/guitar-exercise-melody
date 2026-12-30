import { useState } from 'react';
import { DEFAULT_MIX, type Mixer, type Part } from '../application/mixer';
import { PART_LABELS } from './labels';

const PARTS = Object.keys(DEFAULT_MIX) as Part[];

/** 勾選表示有聲，取消就是靜音；例如關掉旋律，自己彈。 */
export function MixerPanel({ mixer }: { mixer: Mixer }) {
  const [mix, setMix] = useState(DEFAULT_MIX);

  const setMuted = (part: Part, muted: boolean) => {
    setMix({ ...mix, [part]: { ...mix[part], muted } });
    mixer.setMuted(part, muted);
  };
  const setVolume = (part: Part, volume: number) => {
    setMix({ ...mix, [part]: { ...mix[part], volume } });
    mixer.setVolume(part, volume);
  };

  return (
    <div className="mixer" role="group" aria-label="聲音">
      {PARTS.map((part) => (
        <div key={part} className="mixer-part">
          <label>
            <input
              type="checkbox"
              checked={!mix[part].muted}
              onChange={(event) => setMuted(part, !event.target.checked)}
            />
            {PART_LABELS[part]}
          </label>
          <input
            type="range"
            aria-label={`${PART_LABELS[part]}音量`}
            min={0}
            max={100}
            step={5}
            value={Math.round(mix[part].volume * 100)}
            onChange={(event) => setVolume(part, event.target.valueAsNumber / 100)}
          />
        </div>
      ))}
    </div>
  );
}
