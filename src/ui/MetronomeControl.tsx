import { useId, useState } from 'react';
import { DEFAULT_FEEL, GAP_BARS, type Gap, type MetronomeMode, type MetronomeSettings } from '../application/practice';
import { METRONOME_LABELS } from './labels';

const MODES = Object.keys(METRONOME_LABELS) as MetronomeMode[];

/** 數拍指引建議的起點。音樂若照常播放，等於有人幫忙數拍，所以預設一起靜音。 */
const FIRST_GAP: Gap = { on: 2, off: 2, mutesMusic: true };

export function MetronomeControl({ onChange }: { onChange: (settings: MetronomeSettings) => void }) {
  const [settings, setSettings] = useState(DEFAULT_FEEL.metronome);
  const [gap, setGap] = useState(FIRST_GAP); // 關閉後仍記得
  const modeId = useId();
  const update = (changed: Partial<MetronomeSettings>) => {
    const next = { ...settings, ...changed };
    setSettings(next);
    onChange(next);
  };

  const updateGap = (changed: Partial<Gap>) => {
    const next = { ...gap, ...changed };
    setGap(next);
    update({ gap: next });
  };
  const barPicker = (label: string, name: string, key: 'on' | 'off') => (
    <>
      <span>{label}</span>
      <select aria-label={name} value={gap[key]} onChange={(event) => updateGap({ [key]: Number(event.target.value) })}>
        {GAP_BARS.map((bars) => (
          <option key={bars}>{bars}</option>
        ))}
      </select>
    </>
  );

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
      <label className="toggle">
        <input
          type="checkbox"
          checked={settings.gap !== null}
          onChange={(event) => update({ gap: event.target.checked ? gap : null })}
        />
        間隙靜音
      </label>
      {settings.gap && (
        <div className="gap" role="group" aria-label="間隙靜音的設定">
          {barPicker('響', '響的小節數', 'on')}
          {barPicker('靜', '靜的小節數', 'off')}
          <span>小節</span>
          <label className="toggle">
            <input
              type="checkbox"
              checked={gap.mutesMusic}
              onChange={(event) => updateGap({ mutesMusic: event.target.checked })}
            />
            音樂也靜音
          </label>
        </div>
      )}
    </div>
  );
}
