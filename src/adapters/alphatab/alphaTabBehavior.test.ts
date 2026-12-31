import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import type { Click } from '../../domain/playback';
import { countableStart, replaceClicks, silenceBars } from './metronomeEvents';
import { withPlaybackTiming } from './playbackTiming';

/**
 * 設計規劃 7.1 的契約測試：確認 AlphaTab 仍保有我們依賴的行為。
 *
 * 這裡測的是 AlphaTab，不是我們的程式。升級後若有失敗，代表它的行為變了，
 * 要重新檢查依賴該行為的設計，而不是修改期待值讓測試通過。
 */
const { AlphaTabMetronomeEvent, MidiFile, NoteOffEvent, NoteOnEvent } = alphaTab.midi;
type MidiFile = alphaTab.midi.MidiFile;
type Score = alphaTab.model.Score;

const SAMPLE_RATE = 44100;
const BEAT = 960;
const DRUM_CHANNEL = 9;

const dist = path.dirname(createRequire(import.meta.url).resolve('@coderline/alphatab'));
const soundFont = new Uint8Array(fs.readFileSync(path.join(dist, 'soundfont/default.sf3')));

const TWO_BARS = '\\tempo 120 \\ts (4 4) 0.2.4 3.2.4 0.2.4 3.2.4 | 0.2.4 3.2.4 0.2.4 3.2.4';

function parse(tex: string) {
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(tex, new alphaTab.Settings());
  return importer.readScore();
}

function generate(score: Score, settings = new alphaTab.Settings()) {
  const midi = new MidiFile();
  const handler = new alphaTab.midi.AlphaSynthMidiFileHandler(midi);
  const generator = new alphaTab.midi.MidiFileGenerator(score, settings, handler);
  generator.generate();
  return { midi, cursorLookup: generator.tickLookup };
}

const toMidi = (score: Score, settings?: alphaTab.Settings): MidiFile => generate(score, settings).midi;

/** 設計規劃 6.3：產生播放資料時暫時改變每一拍的播放時間，之後還原。這裡固定用 SR 3.0。 */
const generateSwung = (score: Score) =>
  withPlaybackTiming(score, (tick) => (tick % BEAT === 480 ? tick + 240 : tick), () => generate(score));

const eventsOf = (midi: MidiFile) => midi.tracks.flatMap((track) => track.events);

const noteStarts = (midi: MidiFile, channel = 0) =>
  eventsOf(midi)
    .filter((event) => event instanceof NoteOnEvent && event.channel === channel)
    .map((event) => event.tick);

/** 換掉節拍器事件後的播放資料。 */
function withClicks(tex: string, clicks: Click[]) {
  const midi = toMidi(parse(tex));
  replaceClicks(midi, clicks);
  return midi;
}

/** 離線合成，回傳左聲道。 */
function synthesize(midi: MidiFile, play: 'metronome' | 'music'): Float32Array {
  const options = new alphaTab.synth.AudioExportOptions();
  options.soundFonts = [soundFont];
  options.sampleRate = SAMPLE_RATE;
  options.metronomeVolume = play === 'metronome' ? 1 : 0;
  if (play === 'metronome') {
    for (let channel = 0; channel < 16; channel++) options.trackVolume.set(channel, 0);
  }
  const exporter = new alphaTab.synth.AlphaSynthAudioExporter(options);
  exporter.loadSoundFont(soundFont);
  exporter.loadMidiFile(midi);
  exporter.setup();
  const left: number[] = [];
  for (let chunk = exporter.render(500); chunk; chunk = exporter.render(500)) {
    for (let i = 0; i < chunk.samples.length; i += 2) left.push(chunk.samples[i]!);
  }
  return Float32Array.from(left);
}

/**
 * 聲音從靜止到響起的位置，換算成拍（120 BPM，由 0 起算）與該次的最大音量。
 * 靜止超過 silenceSeconds 才算新的一聲；尾音忽強忽弱的樂器要用較長的值。
 */
function soundsIn(samples: Float32Array, silenceSeconds = 0.05) {
  const threshold = 0.005;
  const silence = SAMPLE_RATE * silenceSeconds;
  const sounds: { beat: number; peak: number }[] = [];
  let lastLoud = -Infinity;
  samples.forEach((sample, index) => {
    const level = Math.abs(sample);
    if (level < threshold) return;
    if (index - lastLoud > silence) sounds.push({ beat: index / SAMPLE_RATE / 0.5, peak: 0 });
    const current = sounds.at(-1)!;
    current.peak = Math.max(current.peak, level);
    lastLoud = index;
  });
  return sounds;
}

/** 四捨五入到 1/24 拍，足以分辨三連音、十六分音符與常用的搖擺位置。 */
const beatsOf = (sounds: { beat: number }[]) => sounds.map(({ beat }) => Math.round(beat * 24) / 24);

describe('節拍器', () => {
  const beats = Array.from({ length: 8 }, (_, beat) => beat);

  it('產生的 MIDI 含有每拍一個節拍器事件（官方文件說沒有）', () => {
    const ticks = eventsOf(toMidi(parse(TWO_BARS)))
      .filter((event) => event instanceof AlphaTabMetronomeEvent)
      .map((event) => event.tick);
    expect(ticks).toEqual(beats.map((beat) => beat * BEAT));
  });

  it('刪除部分事件後，只有留下的會響', () => {
    const clicks = [1, 3, 5, 7].map((beat) => ({ tick: beat * BEAT, accent: false }));
    const midi = withClicks(TWO_BARS, clicks);
    expect(beatsOf(soundsIn(synthesize(midi, 'metronome')))).toEqual([1, 3, 5, 7]);
  });

  it('事件全部刪除時，會自動補回整排', () => {
    const midi = withClicks(TWO_BARS, []);
    expect(beatsOf(soundsIn(synthesize(midi, 'metronome')))).toEqual(beats);
  });

  it('可以移到反拍', () => {
    const clicks = [1.5, 5.5].map((beat) => ({ tick: beat * BEAT, accent: false }));
    const midi = withClicks(TWO_BARS, clicks);
    expect(beatsOf(soundsIn(synthesize(midi, 'metronome')))).toEqual([1.5, 5.5]);
  });

  it('重音可以取消', () => {
    const peaks = (accentFirst: boolean) => {
      const clicks = [0, 1].map((beat) => ({ tick: beat * BEAT, accent: accentFirst && beat === 0 }));
      const sounds = soundsIn(synthesize(withClicks(TWO_BARS, clicks), 'metronome'));
      expect(sounds).toHaveLength(2);
      return sounds.map(({ peak }) => peak);
    };
    const [accented, normal] = peaks(true);
    expect(accented! / normal!).toBeGreaterThan(1.1);
    const [first, second] = peaks(false);
    expect(first! / second!).toBeCloseTo(1, 1);
  });
});

describe('播放資料', () => {
  it('移除某一小節的起音後，那一小節沒有聲音，其他小節與曲長不變', () => {
    const tex = '\\tempo 120 \\ts (4 4) 0.2.4 0.2.4 0.2.4 0.2.4 | 0.2.4 0.2.4 0.2.4 0.2.4 | 0.2.4 0.2.4 0.2.4 0.2.4';
    const midi = toMidi(parse(tex));
    const whole = synthesize(toMidi(parse(tex)), 'music');
    silenceBars(midi, [1]);
    expect(noteStarts(midi)).toEqual([0, 1, 2, 3, 8, 9, 10, 11].map((beat) => beat * BEAT));
    const samples = synthesize(midi, 'music');
    expect(samples.length).toBe(whole.length);
    const peak = (from: number, to: number) =>
      samples.slice((from * SAMPLE_RATE) / 2, (to * SAMPLE_RATE) / 2).reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
    expect(peak(6, 8)).toBeLessThan(peak(0, 4) / 30); // 前 1 秒還有上一個音的尾音，之後約剩 2%
    expect(peak(8, 12)).toBeGreaterThan(peak(0, 4) / 2);
  });

  it('所有音軌都會進入播放資料，與畫面顯示哪些軌無關', () => {
    const score = parse(
      '\\track "A" 0.2.1 | \\track "D" { instrument percussion } \\articulation defaults KickHit.1 |',
    );
    expect(noteStarts(toMidi(score), DRUM_CHANNEL)).toEqual([0]);
  });

  it('內建搖擺會移動成對的八分音符，但不處理附點四分後的八分音符', () => {
    const settings = new alphaTab.Settings();
    settings.player.playTripletFeel = true;
    const score = parse('\\ts (4 4) \\tf t8 0.2.8 3.2.8 0.2.4 0.2.4 {d} 3.2.8');
    const starts = noteStarts(toMidi(score, settings));
    expect(starts[1]).toBe(640); // 直拍為 480
    expect(starts.at(-1)).toBe(3 * BEAT + 480); // 沒有移動
  });

  it('改變每一拍的播放時間後，聲音位置跟著改變，三連音不受影響', () => {
    // 第 1 小節的音在反拍（480 tick），第 2 小節的音在三連音第二個位置（320 tick）
    const score = parse(
      '\\tempo 120 \\ts (4 4) r.8 0.2.8 r.2 {d} | r.8 {tu 3} 0.2.8 {tu 3} r.8 {tu 3} r.2 {d}',
    );
    // 樂器起音有固定的延遲，所以比較平移前後的差，不看絕對位置
    const heard = (midi: MidiFile) => soundsIn(synthesize(midi, 'music'), 0.8).map(({ beat }) => beat);
    const before = heard(toMidi(score));
    const after = heard(generateSwung(score).midi);
    expect(before).toHaveLength(2);
    expect(after).toHaveLength(2);
    expect(after[0]! - before[0]!).toBeCloseTo(0.25, 2);
    expect(after[1]! - before[1]!).toBeCloseTo(0, 2);
  });

  it('改變每一拍的播放時間後，音的起訖與游標一起移動，包含附點四分後的八分音符', () => {
    const score = parse('\\ts (4 4) 0.2.8 3.2.8 0.2.4 {d} 3.2.8 0.2.4');
    const { midi, cursorLookup } = generateSwung(score);
    const starts = [0, 720, 960, 2640, 2880];
    expect(noteStarts(midi)).toEqual(starts);
    expect(
      eventsOf(midi)
        .filter((event) => event instanceof NoteOffEvent)
        .map((event) => event.tick),
    ).toEqual([...starts.slice(1), 4 * BEAT]);
    const beats = score.tracks[0]!.staves[0]!.bars[0]!.voices[0]!.beats;
    expect(beats.map((beat) => cursorLookup.getBeatStart(beat))).toEqual(starts);
  });

  it('槌音與勾音較輕，滑音不重新撥；改變播放時間後，彎音與後面的音一起移動', () => {
    const { midi } = generateSwung(parse('5.3{h}.8 7.3.8 7.3{h}.8 5.3.8 5.3{sl}.8 7.3.8 5.3.4'));
    const picked = eventsOf(midi).filter((event) => event instanceof NoteOnEvent && event.channel === 0) as InstanceType<typeof NoteOnEvent>[];
    const loud = picked[0]!.noteVelocity;
    expect(picked.map(({ tick, noteVelocity }) => [tick, noteVelocity < loud])).toEqual([
      [0, false],
      [720, true],
      [960, false],
      [1680, true],
      [1920, false], // 滑到 2640 的音沒有自己的起音
      [2880, false],
    ]);
    const bends = eventsOf(midi).filter((event) => event instanceof alphaTab.midi.NoteBendEvent && event.channel === 0) as InstanceType<typeof alphaTab.midi.NoteBendEvent>[];
    const center = bends[0]!.value;
    const sliding = bends.filter(({ value }) => value !== center).map(({ tick }) => tick);
    expect(Math.min(...sliding)).toBeGreaterThan(1920);
    expect(Math.max(...sliding)).toBe(2640);
  });

  it('改變每一拍的播放時間後，刷弦各弦的先後間隔不變', () => {
    const score = parse('\\ts (4 4) r.8 (0.1 0.2 0.3 2.4).8 {bd 60} r.4 r.2');
    expect(noteStarts(toMidi(score))).toEqual([480, 500, 520, 540]);
    expect(noteStarts(generateSwung(score).midi)).toEqual([720, 740, 760, 780]);
  });

  it('游標會沿用重新載入前的查詢結果，所以改搖擺率後要重新繪譜', () => {
    const score = parse('\\ts (4 4) 0.2.8 3.2.8 0.2.8 3.2.8 0.2.2');
    const track = new Set([0]);
    const previous = generate(score).cursorLookup.findBeat(track, 0);
    const { cursorLookup } = generateSwung(score);
    expect(cursorLookup.findBeat(track, 500)!.start).toBe(0);
    expect(cursorLookup.findBeat(track, 500, previous)!.start).toBe(480); // 舊的位置
  });
});

describe('播放器', () => {
  const { PlayerState } = alphaTab.synth;

  /** 使用不會真的發聲的音訊輸出，讓播放器能在 Node 裡執行；render() 代替音效卡向播放器要聲音。 */
  function createPlayer() {
    const doNothing = () => {};
    let requestSamples = doNothing;
    let reportPlayed: (count: number) => void = doNothing;
    let left: number[] = [];
    const player = new alphaTab.synth.AlphaSynth(
      {
        sampleRate: SAMPLE_RATE,
        ready: { on: (callback: () => void) => (callback(), doNothing), off: doNothing },
        samplesPlayed: { on: (callback: (count: number) => void) => ((reportPlayed = callback), doNothing), off: doNothing },
        sampleRequest: { on: (callback: () => void) => ((requestSamples = callback), doNothing), off: doNothing },
        open: doNothing,
        play: doNothing,
        pause: doNothing,
        destroy: doNothing,
        addSamples: (samples: Float32Array) => {
          for (let i = 0; i < samples.length; i += 2) left.push(samples[i]!);
        },
        resetSamples: doNothing,
        activate: doNothing,
        enumerateOutputDevices: () => Promise.resolve([]),
        setOutputDevice: () => Promise.resolve(),
        getOutputDevice: () => Promise.resolve(null),
      },
      500,
    );
    const render = (seconds: number): Float32Array => {
      left = [];
      while (left.length < seconds * SAMPLE_RATE) {
        const before = left.length;
        requestSamples();
        if (left.length === before) break;
        reportPlayed(left.length - before);
      }
      return Float32Array.from(left);
    };
    return { player, render };
  }

  function createLoadedPlayer(score = parse(TWO_BARS)) {
    const { player, render } = createPlayer();
    player.loadSoundFont(soundFont, false);
    player.loadMidiFile(toMidi(score));
    return { player, render };
  }

  it('音色檔載入前就會送出「已暫停」的狀態', () => {
    const { player } = createPlayer();
    const states: number[] = [];
    player.stateChanged.on(({ state }) => states.push(state));
    expect(player.isReadyForPlayback).toBe(false);
    expect(states).toEqual([PlayerState.Paused]);
  });

  it('播放中重新載入 MIDI 會停止並回到開頭，但保留節拍器音量', () => {
    const { player } = createLoadedPlayer();
    player.metronomeVolume = 0.5;
    player.play();
    player.tickPosition = 3 * BEAT;
    expect(player.state).toBe(PlayerState.Playing);

    player.loadMidiFile(toMidi(parse(TWO_BARS)));
    expect(player.state).toBe(PlayerState.Paused);
    expect(player.tickPosition).toBe(0);
    expect(player.metronomeVolume).toBe(0.5);
  });

  it('循環播放部分小節時，接點前後的拍點間隔不變，也不會離開播放狀態', () => {
    const { player, render } = createLoadedPlayer(parse(`${TWO_BARS} | r.1`));
    let rounds = 0;
    player.finished.on(() => rounds++);
    player.metronomeVolume = 1;
    player.setChannelMute(0, true);
    player.playbackRange = { startTick: 4 * BEAT, endTick: 8 * BEAT };
    player.isLooping = true;
    player.play();
    // 120 BPM：4 拍為 2 秒。取三輪，在第四輪開始前停止
    const beats = soundsIn(render(5.9)).map(({ beat }) => beat);
    expect(beats).toHaveLength(12);
    beats.slice(1).forEach((beat, index) => expect(beat - beats[index]!).toBeCloseTo(1, 1));
    expect(rounds).toBeGreaterThanOrEqual(2);
    expect(player.state).toBe(PlayerState.Playing);
  });

  it('播放中可以各自靜音與調整音量', () => {
    const { player, render } = createLoadedPlayer(
      parse('\\track "A" 0.2.1 | 0.2.1 | 0.2.1 | 0.2.1 | 0.2.1\n\\track "D" { instrument percussion } \\articulation defaults ' + Array(5).fill('KickHit.4 KickHit.4 KickHit.4 KickHit.4').join(' | ')),
    );
    const peak = () => {
      render(0.5); // 等前一個狀態的尾音結束
      return render(1).reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
    };
    player.play();
    player.setChannelMute(0, true);
    const drums = peak();
    expect(drums).toBeGreaterThan(0.01);
    player.setChannelVolume(DRUM_CHANNEL, 0.5);
    expect(peak() / drums).toBeCloseTo(0.5, 1);
    player.setChannelMute(DRUM_CHANNEL, true);
    expect(peak()).toBeLessThan(0.005);
    player.setChannelMute(0, false);
    expect(peak()).toBeGreaterThan(0.01);
  });

  it.each(['KickHit', 'SnareHit', 'RideMiddle', 'PedalHiHatHit'])('音色檔有 %s 的聲音', (articulation) => {
    const score = parse(`\\track "D" { instrument percussion } \\articulation defaults ${articulation}.4 r.4 r.2 |`);
    const [first] = soundsIn(synthesize(toMidi(score), 'music'));
    expect(first?.beat).toBeCloseTo(0, 1);
    expect(first?.peak).toBeGreaterThan(0.01);
  });

  it('停止再播放、重新載入後，各軌的靜音與音量不變', () => {
    const drums = () =>
      parse('\\track "D" { instrument percussion } \\articulation defaults ' + Array(5).fill('KickHit.4 KickHit.4 KickHit.4 KickHit.4').join(' | '));
    const { player, render } = createLoadedPlayer(drums());
    const peak = () => {
      player.play();
      render(0.5);
      const loudest = render(1).reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
      player.stop();
      return loudest;
    };
    const full = peak();
    player.setChannelVolume(DRUM_CHANNEL, 0.5);
    expect(peak() / full).toBeCloseTo(0.5, 2);
    player.loadMidiFile(toMidi(drums()));
    expect(peak() / full).toBeCloseTo(0.5, 2);
    player.setChannelMute(DRUM_CHANNEL, true);
    expect(peak() / full).toBeLessThan(0.005);
    player.loadMidiFile(toMidi(drums()));
    expect(peak() / full).toBeLessThan(0.005);
  });

  describe('預備拍', () => {
    /** 每小節第 1 拍一聲大鼓；節拍器靜音，所以其餘的聲音都是預備拍。 */
    function playKicks(bars: number, prepare: (player: ReturnType<typeof createPlayer>['player']) => void = () => {}) {
      const { player, render } = createLoadedPlayer(
        parse('\\track "D" { instrument percussion } \\articulation defaults ' + Array(bars).fill('KickHit.4 r.4 r.2').join(' | ')),
      );
      player.countInVolume = 1;
      prepare(player);
      player.play();
      return { player, render };
    }
    const heard = (samples: Float32Array) => soundsIn(samples, 0.2).map(({ beat }) => Math.round(beat));

    it('先數一小節才開始，即使節拍器靜音', () => {
      const { player, render } = playKicks(2);
      expect(player.metronomeVolume).toBe(0);
      expect(heard(render(4.4))).toEqual([0, 1, 2, 3, 4, 8]);
    });

    it('跟著播放速度', () => {
      const { render } = playKicks(2, (player) => (player.playbackSpeed = 0.5));
      expect(heard(render(4.4))).toEqual([0, 2, 4, 6, 8]);
    });

    it('循環接回起點時不會再數', () => {
      const { render } = playKicks(3, (player) => {
        player.playbackRange = { startTick: 4 * BEAT, endTick: 8 * BEAT };
        player.isLooping = true;
      });
      expect(heard(render(8.4))).toEqual([0, 1, 2, 3, 4, 8, 12, 16]);
    });

    it('暫停後再播放會重數，從小節中間開始時多數幾拍，讓第 1 拍對齊', () => {
      const { player, render } = playKicks(3);
      render(3); // 4 拍預備拍加 2 拍
      player.pause();
      render(0.5);
      player.tickPosition = 2 * BEAT;
      player.play();
      expect(heard(render(4.4))).toEqual([0, 1, 2, 3, 4, 5, 8]);
    });

    const BARS = 3;
    const inEveryBar = (beats: number[], accent = false) =>
      Array.from({ length: BARS }, (_, bar) =>
        beats.map((beat) => ({ tick: (bar * 4 + beat) * BEAT, accent: accent && beat === 0 })),
      ).flat();
    it.each([
      ['每拍', inEveryBar([0, 1, 2, 3], true)],
      ['每拍，沒有重音', inEveryBar([0, 1, 2, 3])],
      ['八分細分', inEveryBar([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], true)],
      ['八分細分，沒有重音', inEveryBar([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5])],
      ['只響 2、4', inEveryBar([1, 3])],
    ])('改寫節拍器事件後（%s），從第 1、2、3、4 拍開始分別數 4、5、6、7 下', (_, clicks) => {
      const { player, render } = createPlayer();
      const midi = toMidi(parse(Array(BARS).fill('0.2.1').join(' | ')));
      replaceClicks(midi, clicks);
      player.loadSoundFont(soundFont, false);
      player.loadMidiFile(midi);
      player.setChannelMute(0, true);
      player.countInVolume = 1;
      const counted = [0, 1, 2, 3].map((beat) => {
        player.tickPosition = beat * BEAT;
        player.play();
        const { length } = heard(render(5));
        player.stop();
        return length;
      });
      expect(counted).toEqual([4, 5, 6, 7]);
    });

    // 第 1 小節只剩第 1、4 拍，第 2 小節只剩第 2 拍，第 3 小節只剩第 1 拍
    const thinned = [0, 3, 5, 8].map((beat) => ({ tick: beat * BEAT, accent: beat % 4 === 0 }));
    // 最後兩個是搖擺率 3.0 時的反拍
    const singles = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 1.75, 3.75].map((beat) => [`每小節只有第 ${beat} 拍`, inEveryBar([beat], true)] as const);
    it.each([['隨機拿掉幾下', thinned] as const, ...singles])('%s：不論從哪一拍開始，數完都剛好接上小節', (_, clicks) => {
      const { player, render } = createPlayer();
      const midi = toMidi(parse(Array(BARS).fill('0.2.1').join(' | ')));
      replaceClicks(midi, clicks);
      player.loadSoundFont(soundFont, false);
      player.loadMidiFile(midi);
      player.setChannelMute(0, true);
      player.countInVolume = 1;
      for (let beat = 0; beat < BARS * 4; beat++) {
        const start = countableStart(beat * BEAT, clicks);
        expect(Math.floor(start / BEAT / 4)).toBe(Math.floor(beat / 4)); // 仍在同一小節
        player.tickPosition = start;
        player.play();
        expect(heard(render(5)).length, `第 ${beat} 拍`).toBe(4 + ((start / BEAT) % 4));
        player.stop();
      }
    });

    it('節拍器有間隙時，從有聲音的小節開始照常數；靜的小節從頭開始，一律數 4 下', () => {
      const { player, render } = createPlayer();
      const clicks = inEveryBar([0, 1, 2, 3], true).filter(({ tick }) => tick < 4 * BEAT || tick >= 8 * BEAT);
      const midi = toMidi(parse(Array(BARS).fill('0.2.1').join(' | ')));
      replaceClicks(midi, clicks);
      player.loadSoundFont(soundFont, false);
      player.loadMidiFile(midi);
      player.setChannelMute(0, true);
      player.countInVolume = 1;
      const startAndCount = (beat: number) => {
        const start = countableStart(beat * BEAT, clicks);
        player.tickPosition = start;
        player.play();
        const { length } = heard(render(5));
        player.stop();
        return [start / BEAT, length];
      };
      expect([0, 2.5, 4, 5, 7.5, 8, 11].map(startAndCount)).toEqual([[0, 4], [2, 6], [4, 4], [4, 4], [4, 4], [8, 4], [11, 7]]);
    });

    it('數到一半暫停，會留在原本的位置', () => {
      const { player, render } = playKicks(2);
      render(1);
      player.pause();
      render(0.5);
      expect(player.tickPosition).toBe(0);
    });
  });

  it('播放中改變速度立即生效，重新載入後也保留', () => {
    const { player, render } = createLoadedPlayer(parse(`${TWO_BARS} | ${TWO_BARS}`));
    player.metronomeVolume = 1;
    player.setChannelMute(0, true);
    player.play();
    const interval = () => {
      const [first, second] = soundsIn(render(3)).slice(-2).map(({ beat }) => beat);
      return second! - first!;
    };
    expect(interval()).toBeCloseTo(1, 1);
    player.playbackSpeed = 0.5;
    expect(interval()).toBeCloseTo(2, 1);
    player.loadMidiFile(toMidi(parse(TWO_BARS)));
    expect(player.playbackSpeed).toBe(0.5);
  });

  it('改變速度不會改變音高', () => {
    /** 以自相關找出週期，換算成頻率。 */
    const frequency = (samples: Float32Array) => {
      const similarity = (lag: number) => {
        let sum = 0;
        for (let i = 0; i < 4096; i++) sum += samples[i]! * samples[i + lag]!;
        return sum;
      };
      const lags = Array.from({ length: 400 }, (_, index) => index + 100); // 88–441 Hz
      return SAMPLE_RATE / lags.reduce((best, lag) => (similarity(lag) > similarity(best) ? lag : best));
    };
    const heardAt = (speed: number) => {
      const { player, render } = createLoadedPlayer(parse('\\tempo 120 0.3.1 | 0.3.1'));
      player.playbackSpeed = speed;
      player.play();
      render(0.5); // 略過起音
      return frequency(render(0.2));
    };
    expect(heardAt(1)).toBeGreaterThan(194); // 第 3 弦空弦是 196 Hz
    expect(heardAt(1)).toBeLessThan(198);
    expect(heardAt(0.5)).toBeCloseTo(heardAt(1), 0);
    expect(heardAt(1.2)).toBeCloseTo(heardAt(1), 0);
  });

  it('已載入時訂閱 midiLoaded，會立刻觸發一次', () => {
    let calls = 0;
    createLoadedPlayer().player.midiLoaded.on(() => calls++);
    expect(calls).toBe(1);
  });
});

describe('AlphaTex 與排版', () => {
  function render(tex: string, trackCount = 1) {
    const settings = new alphaTab.Settings();
    settings.core.engine = 'svg';
    settings.core.enableLazyLoading = false;
    const renderer = new alphaTab.rendering.ScoreRenderer(settings);
    renderer.width = 1200;
    let svg = '';
    renderer.partialRenderFinished.on(({ renderResult }) => (svg += String(renderResult)));
    renderer.renderScore(parse(tex), Array.from({ length: trackCount }, (_, index) => index));
    return svg;
  }

  it('可在 Node 解析並取得錯誤清單', () => {
    const importer = new alphaTab.importer.AlphaTexImporter();
    importer.initFromString('\\tempo 120 9.9.4', new alphaTab.Settings());
    expect(() => importer.readScore()).toThrow();
    const diagnostics = [
      ...importer.lexerDiagnostics,
      ...importer.parserDiagnostics,
      ...importer.semanticDiagnostics,
    ];
    expect(diagnostics.length).toBeGreaterThan(0);
  });

  it('休止符上的 txt 會顯示，lyrics 不會', () => {
    const svg = render('\\ts (4 4) 0.2.4 {lyrics "SUNG"} r.4 {txt "(2)" lyrics "SILENT"} 0.2.2');
    expect(svg).toContain('>SUNG<');
    expect(svg).toContain('>(2)<');
    expect(svg).not.toContain('SILENT');
  });

  it('輸入實音，五線譜自動高八度記譜', () => {
    const { displayTranspositionPitch } = parse('\\track { instrument acousticguitarsteel } 0.1.1').tracks[0]!.staves[0]!;
    expect(displayTranspositionPitch).toBe(-12);
  });

  it('標誌只在超過 10 小節或超過兩軌時出現', () => {
    // 標誌和譜線畫在同一個 path；沒有標誌時，譜線是 rect
    const hasLogo = (svg: string) => /<path[^>]*fill="#A5A5A5"/.test(svg);
    const bars = (count: number) => Array(count).fill('0.2.1').join(' | ');
    expect(hasLogo(render(bars(10)))).toBe(false);
    expect(hasLogo(render(bars(11)))).toBe(true);
    const track = '\\track "T" 0.2.1 |';
    expect(hasLogo(render(`${track}\n${track}`, 2))).toBe(false);
    expect(hasLogo(render(`${track}\n${track}\n${track}`, 3))).toBe(true);
  });
});
