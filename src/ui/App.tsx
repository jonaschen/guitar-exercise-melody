import { useSyncExternalStore } from 'react';
import './app.css';
import { DEFAULT_SETTINGS, type ExerciseStudio } from '../application/exerciseStudio';
import type { Mixer } from '../application/mixer';
import { plannerFor, type PracticeFeel } from '../application/practice';
import type { Transport } from '../application/ports';
import { CountInControl } from './CountInControl';
import { describeExercise } from './labels';
import { LoopControl } from './LoopControl';
import { MetronomeControl } from './MetronomeControl';
import { MixerPanel } from './MixerPanel';
import { PlaybackBar } from './PlaybackBar';
import { ScorePanel } from './ScorePanel';
import { SettingsPanel } from './SettingsPanel';
import { ThirdPartyNotices } from './ThirdPartyNotices';

interface AppProps {
  scoreSurface: HTMLElement;
  studio: ExerciseStudio;
  transport: Transport;
  mixer: Mixer;
  feel: PracticeFeel;
}

export function App({ scoreSurface, studio, transport, mixer, feel }: AppProps) {
  const { exercise, problem } = useSyncExternalStore(
    (listener) => studio.onStateChange(listener),
    () => studio.getState(),
  );
  return (
    <>
      <main>
        <h1>吉他練習曲產生器</h1>
        <div className="workspace">
          <SettingsPanel initial={DEFAULT_SETTINGS} onGenerate={(settings, seed) => studio.generate(settings, seed)} />
          <div>
            {exercise && <h2>{describeExercise(exercise.request)}</h2>}
            {problem && <p role="alert">無法產生練習曲：{problem}</p>}
            <PlaybackBar transport={transport} tempo={(exercise?.request ?? DEFAULT_SETTINGS).tempo} />
            <div className="practice-row">
              {exercise && <LoopControl exercise={exercise} onChange={(range) => transport.setLoop(range)} />}
              <CountInControl onChange={(enabled) => transport.setCountIn(enabled)} />
              <MetronomeControl onChange={(settings) => feel.apply(plannerFor(settings))} />
            </div>
            <MixerPanel mixer={mixer} />
            <ScorePanel surface={scoreSurface} />
          </div>
        </div>
      </main>
      <ThirdPartyNotices />
    </>
  );
}
