import { useState } from 'react';
import {
  DEFAULT_TRAINING, ROUNDS_PER_STEP, SPEED_RANGE, SPEED_STEPS, type SpeedState, type SpeedTraining,
} from '../application/speedControl';
import { effectiveTempo } from '../application/practice';
import { tempoLabel } from './labels';

interface SpeedTrainerProps {
  /** 曲子原本的速度 */
  tempo: number;
  state: SpeedState;
  /** 沒有循環就不會有下一輪，所以要提醒 */
  isLooping: boolean;
  /** null 結束升速 */
  onTrain: (training: SpeedTraining | null) => void;
}

const MODE_LABELS: Record<SpeedTraining['mode'], string> = { gradual: '逐步加快', stairs: '50% → 75% → 100%' };
const MODES = Object.keys(MODE_LABELS) as SpeedTraining['mode'][];

/** 設定每循環幾輪自動加快。改變設定會從起始速度重新開始。 */
export function SpeedTrainer({ tempo, state, isLooping, onTrain }: SpeedTrainerProps) {
  const [training, setTraining] = useState(DEFAULT_TRAINING); // 關閉後仍記得
  const isOn = state.next !== undefined;
  const update = (changed: Partial<SpeedTraining>) => {
    const next = { ...training, ...changed };
    setTraining(next);
    onTrain(next);
  };
  const bpmOf = (speed: number) => effectiveTempo(tempo, speed);
  const [slowest, fastest] = [bpmOf(SPEED_RANGE.min), bpmOf(SPEED_RANGE.max)];
  const bpms = Array.from({ length: fastest - slowest + 1 }, (_, index) => slowest + index);
  const picker = (label: string, value: number, options: readonly number[], pick: (value: number) => Partial<SpeedTraining>) => (
    <select aria-label={label} value={value} onChange={(event) => update(pick(Number(event.target.value)))}>
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  );

  return (
    <div className="speed-trainer" role="group" aria-label="漸進升速">
      <label className="toggle">
        <input type="checkbox" checked={isOn} onChange={(event) => onTrain(event.target.checked ? training : null)} />
        漸進升速
      </label>
      {isOn && (
        <>
          <select
            aria-label="升速方式"
            value={training.mode}
            onChange={(event) => update({ mode: event.target.value as SpeedTraining['mode'] })}
          >
            {MODES.map((mode) => (
              <option key={mode} value={mode}>
                {MODE_LABELS[mode]}
              </option>
            ))}
          </select>
          {training.mode === 'gradual' && (
            <>
              {picker('起始速度', bpmOf(training.from), bpms, (bpm) => ({ from: bpm / tempo, to: Math.max(bpm / tempo, training.to) }))}
              <span>到</span>
              {picker('目標速度', bpmOf(training.to), bpms, (bpm) => ({ to: bpm / tempo, from: Math.min(bpm / tempo, training.from) }))}
              <span>BPM</span>
            </>
          )}
          <span>每</span>
          {picker('每幾輪', training.roundsPerStep, ROUNDS_PER_STEP, (roundsPerStep) => ({ roundsPerStep }))}
          <span>輪{training.mode === 'gradual' ? '加' : '換下一階'}</span>
          {training.mode === 'gradual' && (
            <>
              {picker('每次加多少 BPM', training.step, SPEED_STEPS, (step) => ({ step }))}
              <span>BPM</span>
            </>
          )}
          <button type="button" onClick={() => onTrain(training)}>
            從頭開始
          </button>
          <span className="hint" role="status">
            {state.next
              ? `目前 ${tempoLabel(bpmOf(state.speed))}，再 ${state.next.rounds} 輪升到 ${tempoLabel(bpmOf(state.next.speed))}。`
              : `已到目標 ${tempoLabel(bpmOf(state.speed))}。`}
            {!isLooping && '請先按「循環」，才會一輪一輪加快。'}
          </span>
        </>
      )}
    </div>
  );
}
