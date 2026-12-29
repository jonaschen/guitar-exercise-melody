import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';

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

function toMidi(score: Score, settings = new alphaTab.Settings()): MidiFile {
  const midi = new MidiFile();
  const handler = new alphaTab.midi.AlphaSynthMidiFileHandler(midi);
  new alphaTab.midi.MidiFileGenerator(score, settings, handler).generate();
  return midi;
}

const eventsOf = (midi: MidiFile) => midi.tracks.flatMap((track) => track.events);

const noteStarts = (midi: MidiFile, channel = 0) =>
  eventsOf(midi)
    .filter((event) => event instanceof NoteOnEvent && event.channel === channel)
    .map((event) => event.tick);

/** 移除原本的節拍器事件，換成指定的位置。 */
function replaceClicks(midi: MidiFile, clicks: { tick: number; accent: boolean }[]) {
  for (const track of midi.tracks) {
    const others = track.events.filter((event) => !(event instanceof AlphaTabMetronomeEvent));
    track.events.splice(0, track.events.length, ...others);
  }
  for (const { tick, accent } of clicks) {
    midi.addEvent(new AlphaTabMetronomeEvent(0, tick, accent ? 0 : 1, BEAT, 0));
  }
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
    const midi = replaceClicks(toMidi(parse(TWO_BARS)), clicks);
    expect(beatsOf(soundsIn(synthesize(midi, 'metronome')))).toEqual([1, 3, 5, 7]);
  });

  it('事件全部刪除時，會自動補回整排', () => {
    const midi = replaceClicks(toMidi(parse(TWO_BARS)), []);
    expect(beatsOf(soundsIn(synthesize(midi, 'metronome')))).toEqual(beats);
  });

  it('可以移到反拍', () => {
    const clicks = [1.5, 5.5].map((beat) => ({ tick: beat * BEAT, accent: false }));
    const midi = replaceClicks(toMidi(parse(TWO_BARS)), clicks);
    expect(beatsOf(soundsIn(synthesize(midi, 'metronome')))).toEqual([1.5, 5.5]);
  });

  it('重音可以取消', () => {
    const peaks = (accentFirst: boolean) => {
      const clicks = [0, 1].map((beat) => ({ tick: beat * BEAT, accent: accentFirst && beat === 0 }));
      const sounds = soundsIn(synthesize(replaceClicks(toMidi(parse(TWO_BARS)), clicks), 'metronome'));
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

  it('自行平移反拍後，聲音位置跟著改變，三連音不受影響', () => {
    // 第 1 小節的音在反拍（480 tick），第 2 小節的音在三連音第二個位置（320 tick）
    const score = parse(
      '\\tempo 120 \\ts (4 4) r.8 0.2.8 r.2 {d} | r.8 {tu 3} 0.2.8 {tu 3} r.8 {tu 3} r.2 {d}',
    );
    const midi = toMidi(score);
    // 樂器起音有固定的延遲，所以比較平移前後的差，不看絕對位置
    const heard = () => soundsIn(synthesize(midi, 'music'), 0.8).map(({ beat }) => beat);
    const before = heard();
    expect(before).toHaveLength(2);

    for (const event of eventsOf(midi)) {
      const isNote = event instanceof NoteOnEvent || event instanceof NoteOffEvent;
      if (isNote && event.tick % BEAT === 480) event.tick += 240; // SR 3.0
    }
    const after = heard();
    expect(after).toHaveLength(2);
    expect(after[0]! - before[0]!).toBeCloseTo(0.25, 2);
    expect(after[1]! - before[1]!).toBeCloseTo(0, 2);
  });
});

describe('播放器', () => {
  const { PlayerState } = alphaTab.synth;

  /** 使用不會真的發聲的音訊輸出，讓播放器能在 Node 裡執行。 */
  function createPlayer() {
    const never = { on: () => () => {}, off: () => {} };
    const doNothing = () => {};
    return new alphaTab.synth.AlphaSynth(
      {
        sampleRate: SAMPLE_RATE,
        ready: { on: (callback: () => void) => (callback(), doNothing), off: doNothing },
        samplesPlayed: never,
        sampleRequest: never,
        open: doNothing,
        play: doNothing,
        pause: doNothing,
        destroy: doNothing,
        addSamples: doNothing,
        resetSamples: doNothing,
        activate: doNothing,
        enumerateOutputDevices: () => Promise.resolve([]),
        setOutputDevice: () => Promise.resolve(),
        getOutputDevice: () => Promise.resolve(null),
      },
      500,
    );
  }

  function createLoadedPlayer() {
    const player = createPlayer();
    player.loadSoundFont(soundFont, false);
    player.loadMidiFile(toMidi(parse(TWO_BARS)));
    return player;
  }

  it('音色檔載入前就會送出「已暫停」的狀態', () => {
    const player = createPlayer();
    const states: number[] = [];
    player.stateChanged.on(({ state }) => states.push(state));
    expect(player.isReadyForPlayback).toBe(false);
    expect(states).toEqual([PlayerState.Paused]);
  });

  it('播放中重新載入 MIDI 會停止並回到開頭，但保留節拍器音量', () => {
    const player = createLoadedPlayer();
    player.metronomeVolume = 0.5;
    player.play();
    player.tickPosition = 3 * BEAT;
    expect(player.state).toBe(PlayerState.Playing);

    player.loadMidiFile(toMidi(parse(TWO_BARS)));
    expect(player.state).toBe(PlayerState.Paused);
    expect(player.tickPosition).toBe(0);
    expect(player.metronomeVolume).toBe(0.5);
  });

  it('已載入時訂閱 midiLoaded，會立刻觸發一次', () => {
    let calls = 0;
    createLoadedPlayer().midiLoaded.on(() => calls++);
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
