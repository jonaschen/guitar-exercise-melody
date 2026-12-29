import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { toAlphaTex } from '../../src/adapters/alphatab/toAlphaTex';
import { generateExercise } from '../../src/generation/generateExercise';

describe('產生的曲子交給 AlphaTab', () => {
  it.each(['G', 'D', 'A'])('%s 調的 30 首都能解析，沒有診斷訊息，音高也一致', (key) => {
    for (let seed = 0; seed < 30; seed++) {
      const result = generateExercise({
        genre: 'pop',
        level: 'beginner',
        key,
        tempo: 80,
        barCount: seed % 2 === 0 ? 4 : 8,
        chordVoicing: 'open',
        chordColor: 'triad',
        position: 'open',
        melodyGoal: 'none',
        seed,
      });
      if (!result.ok) throw new Error(result.reason);
      const importer = new alphaTab.importer.AlphaTexImporter();
      importer.initFromString(toAlphaTex(result.exercise), new alphaTab.Settings());
      const score = importer.readScore();
      expect([
        ...importer.lexerDiagnostics,
        ...importer.parserDiagnostics,
        ...importer.semanticDiagnostics,
      ]).toEqual([]);
      const beats = score.tracks[0]!.staves[0]!.bars.flatMap((bar) => bar.voices[0]!.beats);
      expect(beats.map((beat) => beat.notes[0]?.realValue ?? null)).toEqual(
        result.exercise.bars.flatMap((bar) =>
          bar.melody.map((event) => (event.kind === 'note' ? event.pitch : null)),
        ),
      );
    }
  });
});
