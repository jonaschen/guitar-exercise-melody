import type { Part } from '../../application/mixer';

/**
 * 滑桿在 100% 時各聲部實際的音量。
 *
 * 旋律一次只響一條弦，和弦一次響四到六條，相同的設定下旋律會小 5–7 dB。
 * 這組數值讓旋律比和弦明顯大聲；鼓與節拍器一起提高，才不會被旋律蓋過。
 */
export const PART_GAIN: Readonly<Record<Part, number>> = { melody: 2.2, chords: 0.7, drums: 1.5, metronome: 1.5 };
