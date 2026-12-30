import type { model } from '@coderline/alphatab';
import type { CountLabel } from '../../domain/playback';
import { TRACK } from './toAlphaTex';

/** 把字幕寫在旋律的拍點文字上，重新繪譜後就會顯示在五線譜上方；沒有字幕的位置會清除。 */
export function applyCountLabels(score: model.Score, labels: readonly CountLabel[]): void {
  const textAt = new Map(labels.map(({ tick, text }) => [tick, text]));
  for (const bar of score.tracks[TRACK.melody]!.staves[0]!.bars) {
    for (const beat of bar.voices[0]!.beats) beat.text = textAt.get(beat.absolutePlaybackStart) ?? null;
  }
}
