import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AlphaTabPlayer } from './adapters/alphatab/AlphaTabPlayer';
import { loadPhrases, onPhrasesChanged, savePhrases } from './adapters/browser/phraseStorage';
import { pageTheme, themeStorage } from './adapters/browser/pageTheme';
import { CountGuide } from './application/countGuide';
import { FeelGuide } from './application/feelGuide';
import { ExerciseStudio, MAX_SEED } from './application/exerciseStudio';
import { PhraseBook } from './application/phraseBook';
import { SpeedControl } from './application/speedControl';
import { ThemeSwitch } from './application/theme';
import { App } from './ui/App';

const scoreSurface = document.createElement('div');
const player = new AlphaTabPlayer(scoreSurface, import.meta.env.BASE_URL);
const newSeed = () => Math.floor(Math.random() * (MAX_SEED + 1));
const counting = new CountGuide(player, player);
const feel = new FeelGuide(player);
const speed = new SpeedControl({ current: [player, counting], steady: feel }, player);
const studio = new ExerciseStudio(
  {
    show: (exercise) => {
      counting.show(exercise);
      speed.show(exercise);
    },
  },
  newSeed,
);
const phrases = new PhraseBook({ load: () => loadPhrases(), save: (all) => savePhrases(all), onExternalChange: onPhrasesChanged });
const themes = new ThemeSwitch([pageTheme, player], themeStorage);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App
      scoreSurface={scoreSurface}
      studio={studio}
      transport={player}
      mixer={player}
      feel={feel}
      counting={counting}
      notation={player}
      position={player}
      phrases={phrases}
      speed={speed}
      themes={themes}
    />
  </StrictMode>,
);
