import { useState, useSyncExternalStore } from 'react';
import './app.css';
import { DEFAULT_SETTINGS, type ExerciseStudio } from '../application/exerciseStudio';
import type { CountGuide } from '../application/countGuide';
import type { FeelGuide } from '../application/feelGuide';
import type { Mixer } from '../application/mixer';
import type { NotationView } from '../application/notation';
import type { Transport } from '../application/ports';
import { effectiveTempo } from '../application/practice';
import { CountInControl } from './CountInControl';
import { CountStyleControl } from './CountStyleControl';
import { describeExercise } from './labels';
import { LoopControl } from './LoopControl';
import { MetronomeControl } from './MetronomeControl';
import { MixerPanel } from './MixerPanel';
import { NotationControl } from './NotationControl';
import { PlaybackBar } from './PlaybackBar';
import { ScorePanel } from './ScorePanel';
import { SettingsPanel } from './SettingsPanel';
import { SwingControl } from './SwingControl';
import { ThirdPartyNotices } from './ThirdPartyNotices';

interface AppProps {
  scoreSurface: HTMLElement;
  studio: ExerciseStudio;
  transport: Transport;
  mixer: Mixer;
  feel: FeelGuide;
  counting: CountGuide;
  notation: NotationView;
}

export function App({ scoreSurface, studio, transport, mixer, feel, counting, notation }: AppProps) {
  const { exercise, problem } = useSyncExternalStore(
    (listener) => studio.onStateChange(listener),
    () => studio.getState(),
  );
  const [speed, setSpeed] = useState(1);
  const { tempo } = exercise?.request ?? DEFAULT_SETTINGS;
  return (
    <>
      <main>
        <h1>吉他練習曲產生器</h1>
        <div className="workspace">
          <SettingsPanel initial={DEFAULT_SETTINGS} onGenerate={(settings, seed) => studio.generate(settings, seed)} />
          <div>
            <div className="title-row">
              {exercise && <h2>{describeExercise(exercise.request)}</h2>}
              <CountStyleControl onChange={(style) => counting.setStyle(style)} />
              <NotationControl onChange={(shown) => notation.setNotations(shown)} />
            </div>
            {problem && <p role="alert">無法產生練習曲：{problem}</p>}
            <PlaybackBar
              transport={transport}
              tempo={tempo}
              onSpeedChange={(ratio) => {
                transport.setSpeed(ratio);
                counting.setSpeed(ratio);
                feel.setSpeed(ratio);
                setSpeed(ratio);
              }}
            />
            <div className="practice-row">
              {exercise && <LoopControl exercise={exercise} onChange={(range) => transport.setLoop(range)} />}
              <CountInControl onChange={(enabled) => transport.setCountIn(enabled)} />
              <MetronomeControl onChange={(settings) => feel.setMetronome(settings)} />
              {exercise?.feel === 'swing' && (
                <SwingControl
                  initial={feel.swing}
                  tempo={effectiveTempo(tempo, speed)}
                  onChange={(swing) => feel.setSwing(swing)}
                />
              )}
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
