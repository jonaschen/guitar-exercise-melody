import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AlphaTabPlayer } from './adapters/alphatab/AlphaTabPlayer';
import { sampleExercise } from './application/sampleExercise';
import { App } from './ui/App';

const scoreSurface = document.createElement('div');
const player = new AlphaTabPlayer(scoreSurface, import.meta.env.BASE_URL);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App scoreSurface={scoreSurface} transport={player} />
  </StrictMode>,
);

player.show(sampleExercise);
