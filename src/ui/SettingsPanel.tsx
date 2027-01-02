import { useId, useState } from 'react';
import {
  optionsFor, settingsChanged, withinOptions, type ExerciseSettings, type GenerateSettings,
} from '../application/exerciseStudio';
import { suggestedBy } from '../application/baseSettings';
import type { Likeness } from '../domain/exercise';
import type { Phrase } from '../domain/phrase';
import { AdjustedNotice } from './AdjustedNotice';
import { ChoiceGroup } from './ChoiceGroup';
import { ReferenceControl } from './ReferenceControl';
import { RecallForm } from './RecallForm';
import { useHotkeys } from './useHotkeys';
import {
  barCountLabel,
  ACCOMPANIMENT_LABELS,
  CHORD_COLOR_LABELS,
  CHORD_VOICING_LABELS,
  GENRE_LABELS,
  LEVEL_LABELS,
  MELODY_GOAL_LABELS,
  POSITION_LABELS,
  tempoLabel,
} from './labels';
import { SelectField } from './SelectField';

interface SettingsPanelProps {
  initial: ExerciseSettings;
  /** 可以參考的段落 */
  phrases?: readonly Phrase[];
  /** 沒有 seed 時換一首新的 */
  onGenerate: (settings: GenerateSettings, seed?: number) => void;
  /** 選項改變時告知，讓使用者的段落用同樣的設定伴奏 */
  onChange?: (settings: ExerciseSettings) => void;
}

/** 設定只留在這裡，按下「產生練習曲」才送出，避免練到一半譜被換掉。 */
export function SettingsPanel({ initial, phrases = [], onGenerate, onChange }: SettingsPanelProps) {
  const [settings, setSettings] = useState(initial);
  /** 最近一次改設定時想要的組合；其中不能用的會被換掉，用來提示改了哪些 */
  const [wanted, setWanted] = useState(initial);
  const [referenceId, setReferenceId] = useState<number | null>(null);
  const [likeness, setLikeness] = useState<Likeness>('rhythm');
  const phrase = phrases.find(({ id }) => id === referenceId); // 刪除後就不再參考
  const tempoId = useId();
  const options = optionsFor(settings.genre, settings.level, settings);
  const change = (changed: Partial<ExerciseSettings>) => {
    const next = { ...settings, ...changed };
    setWanted(next);
    const usable = withinOptions(next);
    setSettings(usable);
    onChange?.(usable);
  };
  const generate = (seed?: number) => {
    setWanted(settings);
    const chords = likeness === 'melody' ? phrase?.backing?.chords : undefined;
    const reference = phrase && { name: phrase.name, notes: phrase.notes, likeness, ...(chords && { chords }) };
    onGenerate({ ...settings, ...(reference && { reference }) }, ...(seed === undefined ? [] : [seed]));
  };
  /** 選了基底就換成它建議的曲風、調、速度與長度，之後仍可自己改；目前的程度不能用的會換掉並提示 */
  const choose = (id: number | null) => {
    setReferenceId(id);
    const backing = phrases.find((each) => each.id === id)?.backing;
    if (!backing) return;
    setLikeness('melody');
    change(suggestedBy({ backing }, { level: settings.level, position: settings.position, melodyGoal: settings.melodyGoal }));
  };
  const generateNew = () => generate();
  useHotkeys({ n: generateNew, N: generateNew });

  return (
    <div className="settings-panel card">
      <form
        className="settings-form"
        aria-label="練習曲設定"
        onSubmit={(event) => {
          event.preventDefault();
          generateNew();
        }}
      >
        <ChoiceGroup
          legend="曲風"
          options={options.genres}
          value={settings.genre}
          labelOf={(genre) => GENRE_LABELS[genre]}
          onChange={(genre) => change({ genre })}
        />
        <div>
          <ChoiceGroup
            legend="程度"
            options={options.levels}
            value={settings.level}
            labelOf={(level) => LEVEL_LABELS[level]}
            onChange={(level) => change({ level })}
          />
          <AdjustedNotice before={wanted} after={settings} changed={settingsChanged(wanted, settings)} />
        </div>
        <div>
          <SelectField
            label="和弦按法"
            options={options.chordVoicings}
            locked={options.locked.chordVoicings}
            value={settings.chordVoicing}
            labelOf={(voicing) => CHORD_VOICING_LABELS[voicing]}
            onChange={(chordVoicing) => change({ chordVoicing })}
          />
          <SelectField
            label="和弦色彩"
            options={options.chordColors}
            value={settings.chordColor}
            labelOf={(color) => CHORD_COLOR_LABELS[color]}
            onChange={(chordColor) => change({ chordColor })}
          />
          <SelectField
            label="伴奏"
            options={options.accompaniments}
            value={settings.accompaniment}
            labelOf={(accompaniment) => ACCOMPANIMENT_LABELS[accompaniment]}
            onChange={(accompaniment) => change({ accompaniment })}
          />
          <SelectField
            label="把位"
            options={options.positions}
            locked={options.locked.positions}
            value={settings.position}
            labelOf={(position) => POSITION_LABELS[position]}
            onChange={(position) => change({ position })}
          />
          <SelectField
            label="旋律目標"
            options={options.melodyGoals}
            locked={options.locked.melodyGoals}
            value={settings.melodyGoal}
            labelOf={(goal) => MELODY_GOAL_LABELS[goal]}
            onChange={(melodyGoal) => change({ melodyGoal })}
          />
        </div>
        <ChoiceGroup
          legend="調"
          options={options.keys}
          value={settings.key}
          labelOf={(key) => key}
          onChange={(key) => change({ key })}
        />
        <div className="tempo">
          <label htmlFor={tempoId}>速度</label>
          <output htmlFor={tempoId}>{tempoLabel(settings.tempo)}</output>
          <input
            id={tempoId}
            type="range"
            min={options.tempo.min}
            max={options.tempo.max}
            step={1}
            value={settings.tempo}
            onChange={(event) => change({ tempo: event.target.valueAsNumber })}
          />
        </div>
        <ChoiceGroup
          legend="長度"
          options={options.barCounts}
          value={settings.barCount}
          labelOf={barCountLabel}
          onChange={(barCount) => change({ barCount })}
        />
        {phrases.length > 0 && (
          <ReferenceControl
            phrases={phrases}
            chosen={phrase}
            likeness={likeness}
            barCount={settings.barCount}
            onChoose={choose}
            onLikenessChange={setLikeness}
          />
        )}
        <button type="submit" className="primary">
          產生練習曲
        </button>
      </form>
      <RecallForm onRecall={generate} />
    </div>
  );
}
