import { AlphaTabApi, type model } from '@coderline/alphatab';
import type { PlaybackPlan } from '../../domain/playback';
import type { Tick } from '../../domain/time';

/** 譜上的位置換算成播放的位置。 */
type Timing = (tick: Tick) => Tick;

const beatsOf = (score: model.Score): model.Beat[] =>
  score.tracks.flatMap((track) =>
    track.staves.flatMap((staff) => staff.bars.flatMap((bar) => bar.voices.flatMap((voice) => voice.beats))),
  );

/**
 * 執行 generate 時，暫時改變每一拍的播放時間，之後還原，排版不受影響。
 *
 * AlphaTab 依這些時間產生聲音，也產生游標的查詢表，所以兩者會一起移動（設計規劃 6.3）。
 */
export function withPlaybackTiming<T>(score: model.Score, toPlaybackTick: Timing, generate: () => T): T {
  const original = beatsOf(score).map((beat) => ({ beat, start: beat.playbackStart, duration: beat.playbackDuration }));
  for (const { beat, start, duration } of original) {
    beat.playbackStart = toPlaybackTick(start);
    beat.playbackDuration = toPlaybackTick(start + duration) - beat.playbackStart;
  }
  try {
    return generate();
  } finally {
    for (const { beat, start, duration } of original) {
      beat.playbackStart = start;
      beat.playbackDuration = duration;
    }
  }
}

/** 每次產生播放資料時都套用指定的播放時間，包含 AlphaTab 自己決定重新載入的時候。 */
export class TimedAlphaTabApi extends AlphaTabApi {
  timing: Timing = (tick) => tick;

  override loadMidiForScore(): void {
    // AlphaTab 的建構過程也可能呼叫，那時還沒有樂譜
    if (this.score) withPlaybackTiming(this.score, this.timing, () => super.loadMidiForScore());
  }
}

/** 所有聲部中每個音與休止的起點，由曲首算起，依序且不重複。 */
export const beatStarts = (score: model.Score): Tick[] =>
  [...new Set(beatsOf(score).map((beat) => beat.absolutePlaybackStart))].sort((a, b) => a - b);

/** 播放時間由 before 換成 after 後，原本的播放位置對應到哪裡。在音的中間時依比例換算。 */
export function samePlace(tick: Tick, starts: readonly Tick[], before: Timing, after: Timing): Tick {
  const next = starts.findIndex((start) => before(start) > tick);
  if (next <= 0) return tick;
  const [from, to] = [starts[next - 1]!, starts[next]!];
  const progress = (tick - before(from)) / (before(to) - before(from));
  return Math.round(after(from) + progress * (after(to) - after(from)));
}

/** 兩個計畫放出來是否一樣；starts 是樂譜中所有音的起點。一樣就不必重新載入，播放不會停頓。 */
export const isSamePlan = (a: PlaybackPlan, b: PlaybackPlan, starts: readonly Tick[]): boolean =>
  starts.every((start) => a.toPlaybackTick(start) === b.toPlaybackTick(start)) &&
  a.mutedBars.join() === b.mutedBars.join() &&
  a.clicks.length === b.clicks.length &&
  a.clicks.every(({ tick, accent }, index) => tick === b.clicks[index]!.tick && accent === b.clicks[index]!.accent);
