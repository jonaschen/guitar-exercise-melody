import { useId, useState } from 'react';
import { DEFAULT_FEEL, type MetronomeMode, type MetronomeSettings } from '../application/practice';
import { METRONOME_LABELS } from './labels';

const MODES = Object.keys(METRONOME_LABELS) as MetronomeMode[];

export function MetronomeControl({ onChange }: { onChange: (settings: MetronomeSettings) => void }) {
  const [settings, setSettings] = useState(DEFAULT_FEEL.metronome);
  const modeId = useId();
  const update = (changed: Partial<MetronomeSettings>) => {
    const next = { ...settings, ...changed };
    setSettings(next);
    onChange(next);
  };

  return (
    <div className="metronome">
      <label htmlFor={modeId}>節拍器</label>
      <select
        id={modeId}
        value={settings.mode}
        onChange={(event) => update({ mode: event.target.value as MetronomeMode })}
      >
        {MODES.map((mode) => (
          <option key={mode} value={mode}>
            {METRONOME_LABELS[mode]}
          </option>
        ))}
      </select>
      <label className="toggle">
        <input
          type="checkbox"
          checked={settings.accentFirstBeat}
          disabled={settings.mode === 'backbeat'}
          onChange={(event) => update({ accentFirstBeat: event.target.checked })}
        />
        第 1 拍重音
      </label>
    </div>
  );
}
