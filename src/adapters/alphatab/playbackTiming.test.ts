import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../domain/exercise';
import type { Repeat } from '../../domain/playback';
import { sampleExercise } from './sampleExercise';
import { beatStarts, inFirstRound, isSamePlan, samePlace, startAt, withPlaybackTiming, withRepeat } from './playbackTiming';
import { toAlphaTex } from './toAlphaTex';

/** 只移動反拍，移到 3:1 的位置。 */
const swing = (tick: number) => (tick % 960 === 480 ? tick + 240 : tick);
const straight = (tick: number) => tick;

function load(exercise: Exercise) {
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(toAlphaTex(exercise), new alphaTab.Settings());
  return importer.readScore();
}

/** 每個聲部的起音位置，去除重複。 */
function noteStarts(score: alphaTab.model.Score, channelOf: (track: alphaTab.model.Track) => number) {
  const midi = new alphaTab.midi.MidiFile();
  const settings = new alphaTab.Settings();
  settings.player.playTripletFeel = false;
  const generator = new alphaTab.midi.MidiFileGenerator(score, settings, new alphaTab.midi.AlphaSynthMidiFileHandler(midi));
  generator.generate();
  const notes = midi.tracks.flatMap(({ events }) => events).filter((event) => event instanceof alphaTab.midi.NoteOnEvent);
  return score.tracks.map((track) => [
    ...new Set(notes.filter(({ channel }) => channel === channelOf(track)).map(({ tick }) => tick)),
  ]);
}

describe('withPlaybackTiming', () => {
  it('旋律、和弦與鼓的反拍都用相同的方式平移', () => {
    const eighth = { base: 8, dotted: false, triplet: false } as const;
    const { chords } = sampleExercise.bars[0]!;
    const starts = Array.from({ length: 8 }, (_, index) => index * 480);
    const exercise: Exercise = {
      ...sampleExercise,
      feel: 'swing',
      bars: [
        {
          melody: starts.map((start) => ({ kind: 'note', start, value: eighth, pitch: 64, position: { string: 1, fret: 0 } })),
          chords: starts.map((start) => ({ ...chords[0]!, start, value: eighth })),
          drums: starts.map((start) => ({ start, value: eighth, pieces: ['ride'] })),
        },
      ],
    };
    const score = load(exercise);
    const heard = withPlaybackTiming(score, swing, () => noteStarts(score, (track) => track.playbackInfo.primaryChannel));
    expect(heard).toHaveLength(3);
    for (const part of heard) expect(part).toEqual(starts.map(swing));
  });

  it('做完後樂譜恢復原狀，中途失敗也一樣', () => {
    const score = load(sampleExercise);
    const times = () =>
      score.tracks.flatMap((track) =>
        track.staves[0]!.bars.flatMap((bar) => bar.voices[0]!.beats.map((beat) => [beat.playbackStart, beat.playbackDuration])),
      );
    const before = times();
    withPlaybackTiming(score, swing, () => expect(times()).not.toEqual(before));
    expect(times()).toEqual(before);
    expect(() => withPlaybackTiming(score, swing, () => { throw new Error('失敗'); })).toThrow('失敗');
    expect(times()).toEqual(before);
  });
});

describe('samePlace：改變播放時間後，對應到譜上的同一個位置', () => {
  const starts = [0, 480, 960, 1920];

  it('停在某個音的開頭時，仍在那個音的開頭', () => {
    expect(starts.map((start) => samePlace(start, starts, straight, swing))).toEqual([0, 720, 960, 1920]);
    expect(samePlace(720, starts, swing, straight)).toBe(480);
  });

  it('在音的中間時，依比例換算', () => {
    expect(samePlace(240, starts, straight, swing)).toBe(360);
    expect(samePlace(720, starts, straight, swing)).toBe(840);
  });

  it('最後一個音之後不變', () => {
    expect(samePlace(2500, starts, straight, swing)).toBe(2500);
  });

  it('樂譜中所有聲部的起點，依序且不重複', () => {
    const found = beatStarts(load(sampleExercise));
    expect(found.slice(0, 6)).toEqual([0, 960, 1920, 2400, 2880, 3840]);
    expect(found).toEqual([...new Set(found)].sort((a, b) => a - b));
  });
});

describe('isSamePlan', () => {
  const click = { tick: 0, accent: true };
  const plan = (toPlaybackTick = straight, clicks = [click], mutedBars: number[] = [], repeat: Repeat | null = null) => ({ clicks, mutedBars, repeat, toPlaybackTick });

  it('譜上的音與節拍器聲都在同樣的位置，就不必重新載入', () => {
    expect(isSamePlan(plan(), plan((tick) => tick, [{ ...click }]), [0, 480])).toBe(true);
    expect(isSamePlan(plan(), plan(swing), [0, 960])).toBe(true);
  });

  it('任何一項不同就要重新載入', () => {
    expect(isSamePlan(plan(), plan(swing), [0, 480])).toBe(false);
    expect(isSamePlan(plan(), plan(straight, []), [0, 480])).toBe(false);
    expect(isSamePlan(plan(), plan(straight, [{ tick: 960, accent: true }]), [0, 480])).toBe(false);
    expect(isSamePlan(plan(), plan(straight, [{ tick: 0, accent: false }]), [0, 480])).toBe(false);
    expect(isSamePlan(plan(), plan(straight, [click], [1]), [0, 480])).toBe(false);
    const repeated = (first: number, last: number, rounds: number) => plan(straight, [click], [], { first, last, rounds });
    expect(isSamePlan(repeated(1, 2, 8), repeated(1, 2, 8), [0, 480])).toBe(true);
    for (const other of [plan(), repeated(2, 2, 8), repeated(1, 3, 8), repeated(1, 2, 9)]) {
      expect(isSamePlan(repeated(1, 2, 8), other, [0, 480])).toBe(false);
    }
  });
});

describe('展開好幾輪', () => {
  const BAR = 3840;
  const repeat = { first: 2, last: 3, rounds: 3 };

  it('反覆的小節每一輪都有聲音，前後各一次；游標的查詢表也有每一輪', () => {
    const score = load(sampleExercise);
    const settings = new alphaTab.Settings();
    const midi = new alphaTab.midi.MidiFile();
    const generator = new alphaTab.midi.MidiFileGenerator(score, settings, new alphaTab.midi.AlphaSynthMidiFileHandler(midi));
    withRepeat(score, repeat, () => generator.generate());
    expect(generator.tickLookup.masterBars.map(({ masterBar }) => masterBar.index)).toEqual([0, 1, 2, 1, 2, 1, 2, 3]);
    expect(generator.tickLookup.masterBars.map(({ start }) => start / BAR)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('做完後譜上沒有反覆記號，中途失敗也一樣', () => {
    const score = load(sampleExercise);
    const marks = () => score.masterBars.map((bar) => [bar.isRepeatStart, bar.repeatCount, bar.repeatGroup.isClosed]);
    const before = marks();
    withRepeat(score, repeat, () => expect(marks()).not.toEqual(before));
    expect(marks()).toEqual(before);
    expect(() => withRepeat(score, repeat, () => { throw new Error('失敗'); })).toThrow('失敗');
    expect(marks()).toEqual(before);
  });

  it('任何一輪的位置都換算成第一輪；範圍之後的小節往前移', () => {
    const at = [0.5, 1, 2.75, 3, 3.5, 6.25, 7, 7.5].map((bar) => inFirstRound(bar * BAR, repeat) / BAR);
    expect(at).toEqual([0.5, 1, 2.75, 1, 1.5, 2.25, 3, 3.5]);
    expect(inFirstRound(5 * BAR, null)).toBe(5 * BAR);
  });
});

describe('正在響的音', () => {
  const starts = [0, 480, 960, 1440];
  it('由播放位置找到譜上的起點；搖擺的反拍要到移動後的位置才算開始', () => {
    expect([0, 479, 480, 959, 5000].map((tick) => startAt(tick, starts, straight))).toEqual([0, 0, 480, 480, 1440]);
    expect([480, 719, 720, 960].map((tick) => startAt(tick, starts, swing))).toEqual([0, 0, 480, 960]);
    expect(startAt(100, [], straight)).toBe(0);
  });
});
