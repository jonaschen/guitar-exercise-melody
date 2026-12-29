import './app.css';
import type { Transport } from '../application/ports';
import { PlayControl } from './PlayControl';
import { ScorePanel } from './ScorePanel';
import { ThirdPartyNotices } from './ThirdPartyNotices';

interface AppProps {
  scoreSurface: HTMLElement;
  transport: Transport;
}

export function App({ scoreSurface, transport }: AppProps) {
  return (
    <>
      <main>
        <h1>吉他練習曲產生器</h1>
        <p>開發中，目前只有一首固定的示範曲，用來確認樂譜與播放。</p>
        <PlayControl transport={transport} />
        <ScorePanel surface={scoreSurface} />
      </main>
      <ThirdPartyNotices />
    </>
  );
}
