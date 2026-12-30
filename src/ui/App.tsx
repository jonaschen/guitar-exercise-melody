import { useSyncExternalStore } from 'react';
import './app.css';
import { DEFAULT_SETTINGS, type ExerciseStudio } from '../application/exerciseStudio';
import type { Transport } from '../application/ports';
import { describeExercise } from './labels';
import { LoopControl } from './LoopControl';
import { PlaybackBar } from './PlaybackBar';
import { ScorePanel } from './ScorePanel';
import { SettingsPanel } from './SettingsPanel';
import { ThirdPartyNotices } from './ThirdPartyNotices';

interface AppProps {
  scoreSurface: HTMLElement;
  studio: ExerciseStudio;
  transport: Transport;
}

export function App({ scoreSurface, studio, transport }: AppProps) {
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
            {exercise && <LoopControl exercise={exercise} onChange={(range) => transport.setLoop(range)} />}
            <ScorePanel surface={scoreSurface} />
          </div>
        </div>
      </main>
      <ThirdPartyNotices />
    </>
  );
}
