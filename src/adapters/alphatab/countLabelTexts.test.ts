import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { BAR_TICKS } from '../../domain/time';
import { applyCountLabels } from './countLabelTexts';
import { sampleExercise } from './sampleExercise';
import { toAlphaTex, TRACK } from './toAlphaTex';

function parseSample() {
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(toAlphaTex(sampleExercise), new alphaTab.Settings());
  return importer.readScore();
}
const textsOf = (score: alphaTab.model.Score, track: number) =>
  score.tracks[track]!.staves[0]!.bars.map((bar) => bar.voices[0]!.beats.map(({ text }) => text));

/** 設計規劃 7.2 的字幕，寫成〔小節內的 tick，文字〕。 */
const LABELS = (
  [
    [[0, '1'], [960, '2'], [1920, '3'], [2400, '&'], [2880, '4']],
    [[0, '1'], [960, '2'], [1920, '3'], [2880, '(4)']],
    [[0, '1'], [480, '&'], [960, '2'], [1920, '3'], [2880, '4']],
    [[0, '1'], [960, '2'], [1440, '&'], [1920, '3']],
  ] as [number, string][][]
).flatMap((bar, index) => bar.map(([start, text]) => ({ tick: index * BAR_TICKS + start, text })));

describe('applyCountLabels', () => {
  it('字幕標在旋律的每個起點，休止符也有（設計規劃 7.2）', () => {
    const score = parseSample();
    applyCountLabels(score, LABELS);
    expect(textsOf(score, TRACK.melody)).toEqual([
      ['1', '2', '3', '&', '4'],
      ['1', '2', '3', '(4)'],
      ['1', '&', '2', '3', '4'],
      ['1', '2', '&', '3'],
    ]);
    expect(textsOf(score, TRACK.chords).flat().every((text) => text === null)).toBe(true);
  });

  it('換成新的字幕時，沒有字幕的位置會清除', () => {
    const score = parseSample();
    applyCountLabels(score, LABELS);
    applyCountLabels(score, [{ tick: 960, text: 'Ta' }]);
    expect(textsOf(score, TRACK.melody).flat().filter((text) => text !== null)).toEqual(['Ta']);
    expect(textsOf(score, TRACK.melody)[0]![1]).toBe('Ta');
  });
});
