import { useSyncExternalStore } from 'react';
import type { Transport } from '../application/ports';

export function PlayControl({ transport }: { transport: Transport }) {
  const state = useSyncExternalStore(
    (listener) => transport.onStateChange(listener),
    () => transport.getState(),
  );

  if (state.status === 'playing') {
    return (
      <div className="play-control">
        <button type="button" onClick={() => transport.pause()}>
          暫停
        </button>
      </div>
    );
  }
  return (
    <div className="play-control">
      <button type="button" disabled={state.status !== 'paused'} onClick={() => transport.play()}>
        播放
      </button>
      {state.status === 'loading' && (
        <span role="status">
          <progress aria-label="音色檔載入進度" value={state.progress} />{' '}
          音色檔載入中 {Math.round(state.progress * 100)}%
        </span>
      )}
      {state.status === 'failed' && (
        <span role="alert">音色檔載入失敗，無法播放。請確認網路後重新整理頁面。</span>
      )}
    </div>
  );
}
