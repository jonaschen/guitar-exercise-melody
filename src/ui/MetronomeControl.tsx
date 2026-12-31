import { useId, useState } from 'react';
import { DEFAULT_FEEL, GAP_BARS, RANDOM_MUTE_RATIOS, SINGLE_BEATS, type Gap, type MetronomeMode, type MetronomeSettings } from '../application/practice';
import { beatLabel, METRONOME_LABELS } from './labels';

const MODES = Object.keys(METRONOME_LABELS) as MetronomeMode[];

/** 數拍指引建議的起點。音樂若照常播放，等於有人幫忙數拍，所以預設一起靜音。 */
const FIRST_GAP: Gap = { on: 2, off: 2, mutesMusic: true };

const FIRST_RATIO = 0.2;

export function MetronomeControl({ onChange }: { onChange: (settings: MetronomeSettings) => void }) {
  const [settings, setSettings] = useState(DEFAULT_FEEL.metronome);
  // 關閉後仍記得
  const [gap, setGap] = useState(FIRST_GAP);
  const [ratio, setRatio] = useState<number>(FIRST_RATIO);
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

  const hasFirstBeat = settings.mode === 'single' ? settings.singleBeat === 1 : settings.mode !== 'backbeat';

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
      {settings.mode === 'single' && (
        <select
          aria-label="響在第幾拍"
          value={settings.singleBeat}
          onChange={(event) => update({ singleBeat: Number(event.target.value) })}
        >
          {SINGLE_BEATS.map((beat) => (
            <option key={beat} value={beat}>
              {beatLabel(beat)}
            </option>
          ))}
        </select>
      )}
      <label className="toggle">
        <input
          type="checkbox"
          checked={settings.accentFirstBeat}
          disabled={!hasFirstBeat}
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
      <label className="toggle">
        <input
          type="checkbox"
          checked={settings.randomMute !== null}
          onChange={(event) => update({ randomMute: event.target.checked ? ratio : null })}
        />
        隨機靜音
      </label>
      {settings.randomMute !== null && (
        <select
          aria-label="隨機靜音的比例"
          value={ratio}
          onChange={(event) => {
            const next = Number(event.target.value);
            setRatio(next);
            update({ randomMute: next });
          }}
        >
          {RANDOM_MUTE_RATIOS.map((option) => (
            <option key={option} value={option}>
              {`${option * 100}%`}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
