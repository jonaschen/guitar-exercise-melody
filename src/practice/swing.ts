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

/** 數拍指引第四節的示意表：[BPM, 搖擺率]。速度越快，長短越接近。 */
const AUTO_SWING = [
  [100, 3.0],
  [120, 2.5],
  [150, 2.2],
  [180, 2.0],
  [200, 1.8],
  [240, 1.5],
  [300, 1.0],
] as const;

/** 依實際播放的速度決定搖擺率：在表中線性內插，超出範圍時取兩端的值。 */
export function autoSwingRatio(tempo: number): number {
  const next = AUTO_SWING.findIndex(([bpm]) => tempo <= bpm);
  if (next === 0) return AUTO_SWING[0][1];
  if (next < 0) return AUTO_SWING.at(-1)![1];
  const [slower, slowerRatio] = AUTO_SWING[next - 1]!;
  const [faster, fasterRatio] = AUTO_SWING[next]!;
  return slowerRatio + ((tempo - slower) / (faster - slower)) * (fasterRatio - slowerRatio);
}
