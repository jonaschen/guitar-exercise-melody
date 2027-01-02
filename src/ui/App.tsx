import { useRef, useState, useSyncExternalStore } from 'react';
import './app.css';
import { DEFAULT_SETTINGS, type ExerciseSettings, type ExerciseStudio } from '../application/exerciseStudio';
import { settingsFor } from '../application/baseSettings';
import type { CountGuide } from '../application/countGuide';
import type { Exercise } from '../domain/exercise';
import type { FeelGuide } from '../application/feelGuide';
import type { Mixer } from '../application/mixer';
import type { NotationView } from '../application/notation';
import type { SpeedControl as Speed } from '../application/speedControl';
import type { ThemeSwitch } from '../application/theme';
import type { PhraseBook } from '../application/phraseBook';
import type { PlaybackPosition, Transport } from '../application/ports';
import { effectiveTempo } from '../application/practice';
import { CountInControl } from './CountInControl';
import { CountStyleControl } from './CountStyleControl';
import { Fretboard } from './Fretboard';
import { describeExercise, describePhrase } from './labels';
import { LoopControl } from './LoopControl';
import { MetronomeControl } from './MetronomeControl';
import { MixerPanel } from './MixerPanel';
import { NotationControl } from './NotationControl';
import { PhrasePanel } from './PhrasePanel';
import { PlaybackBar } from './PlaybackBar';
import { ScorePanel } from './ScorePanel';
import { SettingsPanel } from './SettingsPanel';
import { SpeedTrainer } from './SpeedTrainer';
import { SwingControl } from './SwingControl';
import { ThemeControl } from './ThemeControl';
import { ThirdPartyNotices } from './ThirdPartyNotices';

interface AppProps {
  scoreSurface: HTMLElement;
  studio: ExerciseStudio;
  transport: Transport;
  mixer: Mixer;
  feel: FeelGuide;
  counting: CountGuide;
  notation: NotationView;
  position: PlaybackPosition;
  phrases: PhraseBook;
  speed: Speed;
  themes: ThemeSwitch;
}

export function App({
  scoreSurface, studio, transport, mixer, feel, counting, notation, position, phrases, speed, themes,
}: AppProps) {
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
  const speedState = useSyncExternalStore(
    (listener) => speed.onStateChange(listener),
    () => speed.getState(),
  );
  const [hasFretboard, setHasFretboard] = useState(false);
  /** 正在循環的曲子；換曲時播放器會清除循環，所以記住是哪一首 */
  const [looped, setLooped] = useState<Exercise | null>(null);
  const { tempo } = exercise?.request ?? DEFAULT_SETTINGS;
  return (
    <>
      <main>
        <header className="page-header">
          <div>
            <h1>吉他練習曲產生器</h1>
            {exercise && <h2>{titleOf(exercise)}</h2>}
          </div>
          <ThemeControl themes={themes} />
        </header>
        <div className="workspace">
          <SettingsPanel
            initial={DEFAULT_SETTINGS}
            phrases={saved}
            onGenerate={(chosen, seed) => studio.generate(chosen, seed)}
            onChange={(chosen) => {
              settings.current = chosen;
            }}
          />
          <div className="studio">
            <PhrasePanel book={phrases} onShow={(phrase) => studio.showPhrase(phrase, settingsFor(phrase, settings.current))} />
            {problem && <p role="alert">無法產生練習曲：{problem}</p>}
            <PlaybackBar
              transport={transport}
              tempo={tempo}
              speed={speedState.speed}
              onSpeedChange={(ratio) => speed.setSpeed(ratio)}
            />
            <div className="practice-row card">
              {exercise && (
                <LoopControl
                  exercise={exercise}
                  onChange={(range) => {
                    transport.setLoop(range);
                    setLooped(range && exercise);
                  }}
                />
              )}
              <SpeedTrainer
                tempo={tempo}
                state={speedState}
                isLooping={exercise !== null && looped === exercise}
                onTrain={(training) => speed.train(training)}
              />
              <CountInControl onChange={(enabled) => transport.setCountIn(enabled)} />
              <MetronomeControl onChange={(settings) => feel.setMetronome(settings)} />
              {exercise?.feel === 'swing' && (
                <SwingControl
                  initial={feel.swing}
                  tempo={effectiveTempo(tempo, speedState.steadySpeed)}
                  onChange={(swing) => feel.setSwing(swing)}
                />
              )}
              <MixerPanel mixer={mixer} />
            </div>
            <div className="score-card card">
              <div className="score-options">
                <CountStyleControl onChange={(style) => counting.setStyle(style)} />
                <NotationControl onChange={(shown) => notation.setNotations(shown)} />
                <label className="toggle">
                  <input type="checkbox" checked={hasFretboard} onChange={(event) => setHasFretboard(event.target.checked)} />
                  指板
                </label>
              </div>
              <ScorePanel surface={scoreSurface} />
            </div>
            {hasFretboard && exercise && <Fretboard exercise={exercise} position={position} />}
          </div>
        </div>
      </main>
      <ThirdPartyNotices />
    </>
  );
}

const titleOf = ({ phraseName, request }: Exercise) =>
  phraseName === undefined ? describeExercise(request) : describePhrase(phraseName, request);
