import { TICKS_PER_QUARTER, type Tick } from '../domain/time';

/** 搖擺率是長音與短音的比；1 是直拍。 */
export const SWING_RATIO = { min: 1, max: 3.5, step: 0.1 } as const;

const OFFBEAT = TICKS_PER_QUARTER / 2;

/** 把落在反拍的位置往後移；正拍與三連音不動。 */
export const swingTick =
  (ratio: number) =>
  (tick: Tick): Tick =>
    tick % TICKS_PER_QUARTER === OFFBEAT
      ? tick - OFFBEAT + Math.round((TICKS_PER_QUARTER * ratio) / (ratio + 1))
      : tick;
