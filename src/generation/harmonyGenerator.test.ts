import { describe, expect, it } from 'vitest';
import { chordSymbol } from '../domain/harmony';
import { pop } from './genres/pop';
import { generateHarmony, playableProgressions, type HarmonyOptions } from './harmonyGenerator';
import { OPEN_CHORDS } from './openChords';
import { seededRandom } from '../domain/random';

const SEEDS = Array.from({ length: 200 }, (_, seed) => seed);
const axis = ['1', '5', '6m', '4'];
const primary = ['1', '4', '5', '1'];
const degrees = (progression: (typeof pop.progressions)[number]) =>
  progression.map(({ degree, quality }) => `${degree}${quality === 'minor' ? 'm' : ''}`);

const inKey = (key: string, barCount = 4): HarmonyOptions => ({
  key,
  form: Array.from({ length: barCount }, () => ({ rhythm: 'a' })),
  progressions: pop.progressions,
  shapes: OPEN_CHORDS,
});
const symbols = (options: HarmonyOptions, seed = 0) =>
  generateHarmony(options, seededRandom(seed)).map(({ chord }) => chordSymbol(chord));

describe('流行和弦進行', () => {
  it('G 調的 I–V–vi–IV 是 G、D、Em、C', () => {
    const progressions = pop.progressions.filter((p) => degrees(p).join() === axis.join());
    expect(symbols({ ...inKey('G'), progressions })).toEqual(['G', 'D', 'Em', 'C']);
  });

  it.each([
    ['C', []],
    ['G', [axis, primary]],
    ['D', [primary]],
    ['A', [primary]],
    ['E', []],
  ])('%s 調用開放和弦可行的進行', (key, expected) => {
    expect(playableProgressions(inKey(key)).map(degrees)).toEqual(expected);
  });

  it('每個和弦都在開放按法庫中，按法也來自該庫', () => {
    for (const key of ['G', 'D', 'A']) {
      for (const seed of SEEDS) {
        const shapes = generateHarmony(inKey(key), seededRandom(seed));
        expect(shapes.every((shape) => OPEN_CHORDS.includes(shape))).toBe(true);
      }
    }
  });

  it('D 調時，任何 seed 都不會產生 I–V–vi–IV', () => {
    for (const seed of SEEDS) expect(symbols(inKey('D'), seed)).toEqual(['D', 'G', 'A', 'D']);
  });

  it('G 調時，不同 seed 會用到每一種可行的進行；相同 seed 結果相同', () => {
    const results = SEEDS.map((seed) => symbols(inKey('G'), seed).join(' '));
    expect(new Set(results)).toEqual(new Set(['G D Em C', 'G C D G']));
    expect(SEEDS.map((seed) => symbols(inKey('G'), seed).join(' '))).toEqual(results);
  });

  it('8 小節時重複同一個進行', () => {
    const chords = symbols(inKey('G', 8), 3);
    expect(chords).toHaveLength(8);
    expect(chords.slice(4)).toEqual(chords.slice(0, 4));
  });

  it('沒有可行的進行時會說明是哪個調', () => {
    expect(() => symbols(inKey('E'))).toThrow('E');
  });
});
