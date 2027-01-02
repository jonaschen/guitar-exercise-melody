import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { applyNotations } from '../../src/adapters/alphatab/melodyNotations';
import { toAlphaTex, TRACK } from '../../src/adapters/alphatab/toAlphaTex';
import type { PhraseNote, PhrasePitch } from '../../src/domain/phrase';
import type { Exercise } from '../../src/domain/exercise';
import { generateExercise } from '../../src/generation/generateExercise';
import { phraseExercise } from '../../src/generation/phraseExercise';
import { optionsFor } from '../../src/generation/options';

/** 調的主音，實音，落在 C3–B3；簡譜的「1」不加點時就是這個音（記譜為 C4–B4）。 */
const TONICS: Record<string, number> = { C: 48, D: 50, E: 52, F: 53, G: 55, A: 57, B: 59 };
const DEGREES: Record<string, number> = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 };
const ACCIDENTALS: Record<string, number> = { '\u{E260}': -1, '\u{E261}': 0, '\u{E262}': 1 };

function drawNumbered(exercise: Exercise): string {
  const settings = new alphaTab.Settings();
  settings.core.engine = 'svg';
  settings.core.enableLazyLoading = false;
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(toAlphaTex(exercise), settings);
  const score = importer.readScore();
  applyNotations(score, ['numbered']);
  const renderer = new alphaTab.rendering.ScoreRenderer(settings);
  renderer.width = 970;
  let svg = '';
  renderer.partialRenderFinished.on(({ renderResult }) => (svg += String(renderResult)));
  renderer.renderScore(score, [TRACK.melody]);
  return svg;
}

/** 把畫出來的簡譜讀回音高：數字、升降記號、數字上下的點。休止（0）是 null。 */
function readPitches(svg: string, tonic: number): (number | null)[] {
  const beats = new Map<string, number | null>();
  for (const [, id, drawing] of svg.matchAll(/<g class="(_[0-9a-z]+)">([\s\S]*?)(?=<g class="_|<rect|<path|<\/svg>)/g)) {
    const digit = />([0-7])<\/text>/.exec(drawing!);
    if (!digit) continue;
    const middle = Number(/<text x="[^"]+" y="([^"]+)"/.exec(drawing!)![1]);
    const accidental = Object.entries(ACCIDENTALS).find(([sign]) => drawing!.includes(`&#${sign.codePointAt(0)};`));
    // 附點不置中，高低音點置中
    const dots = [...drawing!.matchAll(/translate\([^ ]+ ([^)]+)\)" class="at" >\s*<text style="stroke:none" text-anchor="middle">&#57831;/g)];
    const octave = dots.reduce((sum, [, y]) => sum + (Number(y) < middle ? 1 : -1), 0);
    beats.set(id!, digit[1] === '0' ? null : tonic + DEGREES[digit[1]!]! + (accidental?.[1] ?? 0) + 12 * octave);
  }
  return [...beats.values()];
}

const cases = optionsFor('pop', 'beginner').genres.flatMap((genre) =>
  (['beginner', 'intermediate'] as const).flatMap((level) =>
    optionsFor(genre, level).keys.map((key) => ({ genre, level, key })),
  ),
);

describe('簡譜', () => {
  it.each(cases)('$genre、$level、$key 調：標出主音，每個音的高低與升降都正確，休止是 0', ({ genre, level, key }) => {
    const options = optionsFor(genre, level);
    for (const position of options.positions) {
      const result = generateExercise({
        genre, level, key, position, seed: 3, tempo: 80, barCount: options.barCounts.at(-1)!, melodyGoal: 'none',
        chordVoicing: options.chordVoicings[0]!, accompaniment: 'strum', chordColor: options.chordColors[0]!,
      });
      if (!result.ok) throw new Error(result.reason);
      const svg = drawNumbered(result.exercise);
      expect(svg).toContain(`>1 = ${key}<`);
      const events = result.exercise.bars.flatMap(({ melody }) => melody);
      expect(readPitches(svg, TONICS[key]!)).toEqual(events.map((event) => (event.kind === 'note' ? event.pitch : null)));
    }
  });

  it.each([...new Set(cases.map(({ key }) => key))])('使用者的段落（%s 調）：輸入的 1–7、升降與八度，在簡譜上讀回來都相同', (key) => {
    const value = { base: 8, dotted: false, triplet: false } as const;
    const pitches: PhrasePitch[] = ([1, 2, 3, 4, 5, 6, 7] as const).map((degree) => ({ degree, alter: 0, octave: 0 }));
    pitches.push({ degree: 7, alter: -1, octave: 0 }, { degree: 4, alter: 1, octave: 0 }, { degree: 3, alter: -1, octave: 0 }, { degree: 1, alter: 0, octave: 0 });
    const notes = [...pitches.map((pitch) => ({ value, pitch })), ...Array(5).fill({ value, pitch: null }) as PhraseNote[]];
    const result = phraseExercise({ id: 1, name: '', notes }, {
      genre: key === 'C' ? 'jazz' : key === 'E' ? 'blues' : 'pop', level: 'beginner', key, position: 'open', tempo: 80,
      chordVoicing: 'open', accompaniment: 'strum', chordColor: key === 'C' || key === 'E' ? 'seventh' : 'triad', melodyGoal: 'none',
    });
    if (!result.ok) throw new Error(result.reason);
    const svg = drawNumbered(result.exercise);
    const read = readPitches(svg, TONICS[key]!);
    const events = result.exercise.bars.flatMap(({ melody }) => melody);
    expect(read).toEqual(events.map((event) => (event.kind === 'note' ? event.pitch : null)));
    expect(svg.match(/&#5795[234];/g)).toEqual(['&#57952;', '&#57954;', '&#57952;']); // ♭7、♯4、♭3
  });
});
