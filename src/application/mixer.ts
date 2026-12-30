/** 可以各自靜音與調音量的聲部。 */
export type Part = 'melody' | 'chords' | 'drums' | 'metronome';

export interface PartMix {
  muted: boolean;
  /** 0–1，靜音時仍保留 */
  volume: number;
}

/** 一開始的混音；畫面與播放器都由這裡取得。 */
export const DEFAULT_MIX: Readonly<Record<Part, Readonly<PartMix>>> = {
  melody: { muted: false, volume: 1 },
  chords: { muted: false, volume: 1 },
  drums: { muted: false, volume: 1 },
  metronome: { muted: true, volume: 1 },
};

/** 播放中立即生效，換曲後保留。 */
export interface Mixer {
  setMuted(part: Part, muted: boolean): void;
  setVolume(part: Part, volume: number): void;
}
