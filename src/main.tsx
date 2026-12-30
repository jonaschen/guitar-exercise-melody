import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AlphaTabPlayer } from './adapters/alphatab/AlphaTabPlayer';
import { CountGuide } from './application/countGuide';
import { ExerciseStudio, MAX_SEED } from './application/exerciseStudio';
import { App } from './ui/App';

const scoreSurface = document.createElement('div');
const player = new AlphaTabPlayer(scoreSurface, import.meta.env.BASE_URL);
const newSeed = () => Math.floor(Math.random() * (MAX_SEED + 1));
const counting = new CountGuide(player, player);
const studio = new ExerciseStudio(counting, newSeed);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App
      scoreSurface={scoreSurface}
      studio={studio}
      transport={player}
      mixer={player}
      feel={player}
      counting={counting}
    />
  </StrictMode>,
);
