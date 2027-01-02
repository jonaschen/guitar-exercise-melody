import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { gainOf } from '../../src/adapters/alphatab/partGain';
import { toAlphaTex, TRACK } from '../../src/adapters/alphatab/toAlphaTex';
import type { Exercise } from '../../src/domain/exercise';
import { TICKS_PER_QUARTER } from '../../src/domain/time';
import { generateExercise } from '../../src/generation/generateExercise';

const SAMPLE_RATE = 44100;
const dist = path.dirname(createRequire(import.meta.url).resolve('@coderline/alphatab'));
const soundFont = new Uint8Array(fs.readFileSync(path.join(dist, 'soundfont/default.sf3')));

type TrackPart = keyof typeof TRACK;

/** 用實際的音色離線合成，只留指定的聲部，音量滑桿在 100% 的位置。回傳左右聲道的平均。 */
function synthesize(exercise: Exercise, parts: TrackPart[]): Float32Array {
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(toAlphaTex(exercise), new alphaTab.Settings());
  const score = importer.readScore();
  const midi = new alphaTab.midi.MidiFile();
  const handler = new alphaTab.midi.AlphaSynthMidiFileHandler(midi);
  new alphaTab.midi.MidiFileGenerator(score, new alphaTab.Settings(), handler).generate();

  const options = new alphaTab.synth.AudioExportOptions();
  options.soundFonts = [soundFont];
  options.sampleRate = SAMPLE_RATE;
  options.metronomeVolume = 0;
  for (const part of Object.keys(TRACK) as TrackPart[]) {
    const { primaryChannel, secondaryChannel } = score.tracks[TRACK[part]]!.playbackInfo;
    for (const channel of [primaryChannel, secondaryChannel]) {
      options.trackVolume.set(channel, parts.includes(part) ? gainOf(part, exercise) : 0);
    }
  }
  const exporter = new alphaTab.synth.AlphaSynthAudioExporter(options);
  exporter.loadSoundFont(soundFont);
  exporter.loadMidiFile(midi);
  exporter.setup();
  const mono: number[] = [];
  for (let chunk = exporter.render(500); chunk; chunk = exporter.render(500)) {
    for (let i = 0; i < chunk.samples.length; i += 2) mono.push((chunk.samples[i]! + chunk.samples[i + 1]!) / 2);
  }
  return Float32Array.from(mono);
}

const loudness = (samples: Float32Array) =>
  Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
const decibels = (ratio: number) => 20 * Math.log10(ratio);

/** 旋律與和弦同時響起時（第 1、3 拍），旋律大多少 dB，取中位數。 */
function melodyLead(exercise: Exercise, melody: Float32Array, chords: Float32Array): number {
  const samplesPerTick = (60 / exercise.request.tempo / TICKS_PER_QUARTER) * SAMPLE_RATE;
  const leads = exercise.bars
    .flatMap((bar, index) =>
      bar.melody
        .filter(({ kind, start }) => kind === 'note' && start % (2 * TICKS_PER_QUARTER) === 0)
        .map(({ start }) => Math.round((index * 4 * TICKS_PER_QUARTER + start) * samplesPerTick)),
    )
    .map((from) => {
      const onset = (samples: Float32Array) => loudness(samples.subarray(from, from + SAMPLE_RATE * 0.15));
      return decibels(onset(melody) / onset(chords));
    })
    .sort((a, b) => a - b);
  return leads[Math.floor(leads.length / 2)]!;
}

describe('各聲部的音量平衡', () => {
  it.each([
    { genre: 'pop', key: 'G', barCount: 4, chordColor: 'triad', accompaniment: 'strum', seed: 77 },
    { genre: 'pop', key: 'G', barCount: 4, chordColor: 'added', accompaniment: 'arpeggio', seed: 77 },
    { genre: 'blues', key: 'A', barCount: 12, chordColor: 'seventh', accompaniment: 'strum', seed: 1 },
    { genre: 'jazz', key: 'C', barCount: 4, chordColor: 'seventh', accompaniment: 'strum', seed: 3 },
  ] as const)('$genre、$accompaniment：旋律聽起來比和弦大聲，鼓聽得到但不蓋過旋律，相加不破音', (song) => {
    const result = generateExercise({
      level: 'beginner', tempo: 80, chordVoicing: 'open', position: 'open', melodyGoal: 'none', ...song,
    });
    if (!result.ok) throw new Error(result.reason);
    const { exercise } = result;
    const [melody, chords, drums] = [['melody'], ['chords'], ['drums']].map((parts) =>
      synthesize(exercise, parts as TrackPart[]),
    ) as [Float32Array, Float32Array, Float32Array];

    // 差 3 dB 大約是「明顯較大聲」
    expect(melodyLead(exercise, melody, chords)).toBeGreaterThan(2.5);
    const drumsBelow = decibels(loudness(melody) / loudness(drums));
    expect(drumsBelow).toBeGreaterThan(0);
    expect(drumsBelow).toBeLessThan(16);
    const mix = synthesize(exercise, ['melody', 'chords', 'drums']);
    expect(mix.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0)).toBeLessThan(0.7);
  }, 30_000);
});
