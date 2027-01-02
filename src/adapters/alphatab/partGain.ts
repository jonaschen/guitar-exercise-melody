import type { Exercise } from '../../domain/exercise';
import type { Part } from '../../application/mixer';

/**
 * 滑桿在 100% 時各聲部實際的音量。
 *
 * 旋律一次只響一條弦，和弦一次響四到六條，相同的設定下旋律會小 5–7 dB。
 * 這組數值讓旋律比和弦明顯大聲；鼓與節拍器一起提高，才不會被旋律蓋過。
 */
const PART_GAIN: Readonly<Record<Part, number>> = { melody: 2.2, chords: 0.7, drums: 1.5, metronome: 1.5 };
/** 分解和弦一次只撥一條弦，比整組刷下去小聲。 */
const ARPEGGIO_GAIN = 1;

export function gainOf(part: Part, exercise: Exercise | null): number {
  return part === 'chords' && exercise?.request.accompaniment === 'arpeggio' ? ARPEGGIO_GAIN : PART_GAIN[part];
}
