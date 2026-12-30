import { useId, useState, useSyncExternalStore } from 'react';
import type { Transport } from '../application/ports';
import { effectiveTempo } from '../application/practice';
import { tempoLabel } from './labels';
import { useHotkeys } from './useHotkeys';

/** 播放速度，單位是百分比；100 是曲子原本的速度。 */
const SPEED = { min: 50, max: 120, step: 5, initial: 100 };

interface PlaybackBarProps {
  transport: Transport;
  /** 曲子原本的速度，用來換算實際的 BPM */
  tempo: number;
  /** 1 是原速 */
  onSpeedChange: (ratio: number) => void;
}

export function PlaybackBar({ transport, tempo, onSpeedChange }: PlaybackBarProps) {
  const { status, ...details } = useSyncExternalStore(
    (listener) => transport.onStateChange(listener),
    () => transport.getState(),
  );
  const [speed, setSpeed] = useState(SPEED.initial);
  const speedId = useId();
  const isPlaying = status === 'playing';
  const isReady = isPlaying || status === 'paused';

  const togglePlayback = () => {
    if (isPlaying) transport.pause();
    else if (isReady) transport.play();
  };
  const changeSpeed = (wanted: number) => {
    const next = Math.min(SPEED.max, Math.max(SPEED.min, wanted));
    setSpeed(next);
    onSpeedChange(next / 100);
  };
  useHotkeys({
    ' ': togglePlayback,
    '[': () => changeSpeed(speed - SPEED.step),
    ']': () => changeSpeed(speed + SPEED.step),
  });

  return (
    <div className="playback-bar" role="group" aria-label="播放控制">
      <button type="button" disabled={!isReady} onClick={togglePlayback}>
        {isPlaying ? '暫停' : '播放'}
      </button>
      <button type="button" disabled={!isReady} onClick={() => transport.stop()}>
        停止
      </button>
      <div className="speed">
        <label htmlFor={speedId}>播放速度</label>
        <input
          id={speedId}
          type="range"
          min={SPEED.min}
          max={SPEED.max}
          step={SPEED.step}
          value={speed}
          onChange={(event) => changeSpeed(event.target.valueAsNumber)}
        />
        <output htmlFor={speedId}>
          {speed}%（{tempoLabel(effectiveTempo(tempo, speed / 100))}）
        </output>
      </div>
      {'progress' in details && (
        <span role="status">
          <progress aria-label="音色檔載入進度" value={details.progress} />{' '}
          音色檔載入中 {Math.round(details.progress * 100)}%
        </span>
      )}
      {status === 'failed' && (
        <span role="alert">音色檔載入失敗，無法播放。請確認網路後重新整理頁面。</span>
      )}
    </div>
  );
}
