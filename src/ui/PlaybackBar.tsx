import { useId, useSyncExternalStore } from 'react';
import type { Transport } from '../application/ports';
import { effectiveTempo } from '../application/practice';
import { SPEED_RANGE } from '../application/speedControl';
import { tempoLabel } from './labels';
import { useHotkeys } from './useHotkeys';

/** 手動調整的單位是百分比；100 是曲子原本的速度。 */
const SPEED = { min: SPEED_RANGE.min * 100, max: SPEED_RANGE.max * 100, step: 5 };

interface PlaybackBarProps {
  transport: Transport;
  /** 曲子原本的速度，用來換算實際的 BPM */
  tempo: number;
  /** 目前的播放速度，1 是原速；漸進升速時會自己改變 */
  speed: number;
  onSpeedChange: (ratio: number) => void;
}

export function PlaybackBar({ transport, tempo, speed: ratio, onSpeedChange }: PlaybackBarProps) {
  const { status, ...details } = useSyncExternalStore(
    (listener) => transport.onStateChange(listener),
    () => transport.getState(),
  );
  const speed = Math.round(ratio * 100);
  const speedId = useId();
  const isPlaying = status === 'playing';
  const isReady = isPlaying || status === 'paused';

  const togglePlayback = () => {
    if (isPlaying) transport.pause();
    else if (isReady) transport.play();
  };
  const changeSpeed = (wanted: number) => {
    onSpeedChange(Math.min(SPEED.max, Math.max(SPEED.min, wanted)) / 100);
  };
  useHotkeys({
    ' ': togglePlayback,
    '[': () => changeSpeed(speed - SPEED.step),
    ']': () => changeSpeed(speed + SPEED.step),
  });

  return (
    <div className="playback-bar" role="group" aria-label="播放控制">
      <button type="button" className={`primary ${isPlaying ? 'pause' : 'play'}`} disabled={!isReady} onClick={togglePlayback}>
        {isPlaying ? '暫停' : '播放'}
      </button>
      <button type="button" className="stop" disabled={!isReady} onClick={() => transport.stop()}>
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
          {speed}%（{tempoLabel(effectiveTempo(tempo, ratio))}）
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
