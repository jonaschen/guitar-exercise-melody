/** 實際播放的 BPM。畫面、字幕與搖擺率都用這個整數，彼此才會一致。speed 為 1 是原速。 */
export const effectiveTempo = (tempo: number, speed: number): number => Math.round(tempo * speed);
