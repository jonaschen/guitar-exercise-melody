import type { Bar, MelodyEvent, Slur } from '../domain/exercise';
import type { FretPosition } from '../domain/fretboard';
import { durationOf, TICKS_PER_QUARTER, type NoteValue, type Tick } from '../domain/time';
import type { Random } from '../domain/random';

/** 由一個音走到緊接著的下一個音，中間沒有休止。 */
export interface Move {
  from: FretPosition;
  fromValue: NoteValue;
  to: FretPosition;
  /** 下一個音在小節中的起點 */
  start: Tick;
}

/** 撥一次弦之後最多連幾個音；再多聲音會太小 */
const LONGEST_RUN = 2;
/** 滑音最多滑幾格，才不會離開把位 */
const LONGEST_SLIDE = 2;
/** 可以滑的地方，有多少比例用滑音 */
const SLIDE_SHARE = 0.6;

/** 能不能只用左手連過去：同一條弦的不同格、不落在正拍，而且前一個音還沒變小聲。 */
export const canSlur = ({ from, fromValue, to, start }: Move): boolean =>
  from.string === to.string &&
  from.fret !== to.fret &&
  start % TICKS_PER_QUARTER !== 0 &&
  durationOf(fromValue) <= TICKS_PER_QUARTER;

/** 滑音要有時間滑，所以出發的音至少是八分音符；空弦沒有手指可滑。 */
const canSlide = ({ from, fromValue, to }: Move): boolean =>
  from.fret > 0 &&
  to.fret > from.fret &&
  to.fret - from.fret <= LONGEST_SLIDE &&
  durationOf(fromValue) >= TICKS_PER_QUARTER / 2;

/** 在一小節的旋律中，把能連的音連起來。 */
export function addSlurs(melody: MelodyEvent[], random: Random): MelodyEvent[] {
  let run = 0; // 上次撥弦之後已經連了幾個音
  return melody.map((event, index) => {
    const slur = run < LONGEST_RUN ? slurBetween(event, melody[index + 1], run, random) : null;
    if (!slur) {
      run = 0;
      return event;
    }
    run = slur === 'slide' ? LONGEST_RUN : run + 1; // 滑完手的位置變了，下一個音重新撥
    return { ...event, slur };
  });
}

function slurBetween(event: MelodyEvent, next: MelodyEvent | undefined, run: number, random: Random): Slur | null {
  if (event.kind === 'rest' || next?.kind !== 'note') return null;
  const move: Move = { from: event.position, fromValue: event.value, to: next.position, start: next.start };
  if (!canSlur(move)) return null;
  if (run === 0 && canSlide(move) && random() < SLIDE_SHARE) return 'slide';
  return move.to.fret > move.from.fret ? 'hammerOn' : 'pullOff';
}

export const countSlurs = (bars: readonly Bar[]): number =>
  bars.flatMap(({ melody }) => melody).filter((event) => event.kind === 'note' && event.slur).length;
