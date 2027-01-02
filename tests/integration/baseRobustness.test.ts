import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { toAlphaTex } from '../../src/adapters/alphatab/toAlphaTex';
import { readBases, type ExerciseBase } from '../../src/application/baseFile';
import { settingsFor, settingsForBase } from '../../src/application/baseSettings';
import type { Exercise } from '../../src/domain/exercise';
import { findViolations } from '../../src/domain/exerciseRules';
import { majorScale } from '../../src/domain/harmony';
import { pick, seededRandom } from '../../src/domain/random';
import { DEFAULT_SETTINGS } from '../../src/application/exerciseStudio';
import { generateExercise } from '../../src/generation/generateExercise';
import { optionsFor } from '../../src/generation/options';
import { phraseExercise } from '../../src/generation/phraseExercise';

/** D 換成隨機的音 */
const RHYTHMS = [
  'D:1', 'D:2 D:2', 'D:2. D:4', 'D:4. D:8 D:2', 'D:8 D:4 D:8 D:4 D:4', 'D:8t D:8t D:8t D:16 D:16 D:8 D:8. D:16 D:4',
  '0:8 D:8 0:4 D:8t 0:8t D:8t D:4', '0:1', 'D:16 D:16 D:16 D:16 D:4 0:2', 'D:8 D:2 D:8 D:4',
];

/** 格式正確，但音域、節奏、和弦、長度都很隨便的基底。 */
function randomBase(seed: number): ExerciseBase | null {
  const random = seededRandom(seed);
  const genre = pick(['pop', 'blues', 'jazz'] as const, random);
  const key = pick(['C', 'G', 'D', 'A', 'E'], random);
  const scale = majorScale(key);
  let step = 3;
  const note = () => {
    step = Math.max(-7, Math.min(13, step + Math.floor(random() * 9) - 4));
    return `${pick(['', '', '', '', '#', 'b'], random)}${(((step % 7) + 7) % 7) + 1}${step >= 7 ? "'" : step < 0 ? ',' : ''}`;
  };
  const bars = Array.from({ length: 1 + Math.floor(random() * 32) }, () => ({
    chord: pick(scale, random) + pick(['', 'm', '7', 'm7', 'maj7', 'add9'], random),
    melody: pick(RHYTHMS, random).replaceAll('D', note),
  }));
  const result = readBases(JSON.stringify({ format: 'guitar-exercise-base', version: 1, name: '隨機', genre, key, tempo: 140, accompaniment: 'strum', bars }));
  return result.ok ? result.bases[0]! : null;
}
const bases = Array.from({ length: 400 }, (_, seed) => randomBase(seed)).filter((base) => base !== null);

function diagnosticsOf(exercise: Exercise) {
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(toAlphaTex(exercise), new alphaTab.Settings());
  importer.readScore();
  return [...importer.lexerDiagnostics, ...importer.parserDiagnostics, ...importer.semanticDiagnostics];
}

describe('匯入成功的基底一定能用', () => {
  it('有足夠多隨機的基底', () => expect(bases.length).toBeGreaterThan(100));

  it('匯入後顯示得出來，用它自己的調與速度', () => {
    for (const base of bases) {
      const result = phraseExercise({ id: 1, ...base }, settingsFor({ id: 1, ...base }, DEFAULT_SETTINGS));
      if (!result.ok) throw new Error(result.reason);
      expect(result.exercise.request).toMatchObject({ key: base.backing.key, tempo: 140 });
      expect(findViolations(result.exercise)).toEqual([]);
      expect(diagnosticsOf(result.exercise)).toEqual([]);
    }
  }, 30_000);

  it('每個調、程度與長度都產生得出來，AlphaTab 也讀得懂', () => {
    const failed: unknown[] = [];
    for (const [seed, base] of bases.entries()) {
      const random = seededRandom(seed);
      for (const level of ['beginner', 'intermediate'] as const) {
        for (const barCount of optionsFor(base.backing.genre, level).barCounts) {
          const options = optionsFor(base.backing.genre, level);
          const chordVoicing = pick(options.chordVoicings, random);
          const chordColor = pick(optionsFor(base.backing.genre, level, { chordVoicing }).chordColors, random);
          const key = pick(optionsFor(base.backing.genre, level, { chordVoicing, chordColor }).keys, random);
          const settings = {
            ...settingsForBase(base, { level, barCount }),
            chordVoicing, chordColor, key, position: pick(options.positions, random), melodyGoal: pick(options.melodyGoals, random),
          };
          const reference = { name: base.name, notes: base.notes, likeness: 'melody', chords: base.backing.chords } as const;
          const result = generateExercise({ ...settings, seed, reference });
          if (!result.ok) failed.push({ seed, ...settings, reason: result.reason });
          else if (barCount <= 8) expect(diagnosticsOf(result.exercise)).toEqual([]);
        }
      }
    }
    expect(failed).toEqual([]);
  }, 60_000);
});
