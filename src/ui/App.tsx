import { useRef, useState, useSyncExternalStore } from 'react';
import './app.css';
import { DEFAULT_SETTINGS, type ExerciseSettings, type ExerciseStudio } from '../application/exerciseStudio';
import type { CountGuide } from '../application/countGuide';
import type { Exercise } from '../domain/exercise';
import type { FeelGuide } from '../application/feelGuide';
import type { Mixer } from '../application/mixer';
import type { NotationView } from '../application/notation';
import type { PhraseBook } from '../application/phraseBook';
import type { Transport } from '../application/ports';
import { effectiveTempo } from '../application/practice';
import { CountInControl } from './CountInControl';
import { CountStyleControl } from './CountStyleControl';
import { describeExercise, describePhrase } from './labels';
import { LoopControl } from './LoopControl';
import { MetronomeControl } from './MetronomeControl';
import { MixerPanel } from './MixerPanel';
import { NotationControl } from './NotationControl';
import { PhrasePanel } from './PhrasePanel';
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
  phrases: PhraseBook;
}

export function App({ scoreSurface, studio, transport, mixer, feel, counting, notation, phrases }: AppProps) {
  const { exercise, problem } = useSyncExternalStore(
    (listener) => studio.onStateChange(listener),
    () => studio.getState(),
  );
  const { phrases: saved } = useSyncExternalStore(
    (listener) => phrases.onStateChange(listener),
    () => phrases.getState(),
  );
  /** 面板上目前選的設定，只在演奏段落時讀取 */
  const settings = useRef<ExerciseSettings>(DEFAULT_SETTINGS);
  const [speed, setSpeed] = useState(1);
  const { tempo } = exercise?.request ?? DEFAULT_SETTINGS;
  return (
    <>
      <main>
        <h1>吉他練習曲產生器</h1>
        <div className="workspace">
          <SettingsPanel
            initial={DEFAULT_SETTINGS}
            phrases={saved}
            onGenerate={(chosen, seed) => studio.generate(chosen, seed)}
            onChange={(chosen) => {
              settings.current = chosen;
            }}
          />
          <div>
            <div className="title-row">
              {exercise && <h2>{titleOf(exercise)}</h2>}
              <CountStyleControl onChange={(style) => counting.setStyle(style)} />
              <NotationControl onChange={(shown) => notation.setNotations(shown)} />
            </div>
            <PhrasePanel book={phrases} onShow={(phrase) => studio.showPhrase(phrase, settings.current)} />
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

const titleOf = ({ phraseName, request }: Exercise) =>
  phraseName === undefined ? describeExercise(request) : describePhrase(phraseName, request);
