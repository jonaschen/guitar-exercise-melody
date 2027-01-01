import { effectiveTempo } from '../domain/tempo';

/** 播放速度可調的範圍，1 是原速。 */
export const SPEED_RANGE = { min: 0.5, max: 1.2 } as const;

/** 固定階梯：先放慢一半，確定做得到再加快。 */
export const STAIRS = [0.5, 0.75, 1] as const;

/** 每次提高多少 BPM、每幾輪提高一次可以選的值。 */
export const SPEED_STEPS = [2, 4, 6, 8, 10] as const;
export const ROUNDS_PER_STEP = [1, 2, 3, 4] as const;

export interface SpeedTraining {
  /** 由起始速度每次加幾 BPM，或固定的 50% → 75% → 100% */
  mode: 'gradual' | 'stairs';
  /** 起始與目標速度，1 是原速；用倍率記，換成不同速度的曲子仍然適用。只用在 gradual */
  from: number;
  to: number;
  step: number;
  roundsPerStep: number;
}

export const DEFAULT_TRAINING: SpeedTraining = { mode: 'gradual', from: 0.75, to: 1, step: 4, roundsPerStep: 2 };

/** 依序使用的速度倍率，最後一個是目標。 */
export function speedSteps({ mode, from, to, step }: SpeedTraining, tempo: number): number[] {
  if (mode === 'stairs') return [...STAIRS];
  const target = effectiveTempo(tempo, to);
  const steps: number[] = [];
  for (let bpm = effectiveTempo(tempo, from); bpm < target; bpm += step) steps.push(bpm / tempo);
  return [...steps, target / tempo];
}

export interface Progress {
  speed: number;
  /** 下一個速度，以及還要播幾輪；已到目標時是 null */
  next: { speed: number; rounds: number } | null;
}

/** 播完幾輪之後該用什麼速度。到達目標後就停在那裡。 */
export function progressAfter(rounds: number, training: SpeedTraining, tempo: number): Progress {
  const steps = speedSteps(training, tempo);
  const { roundsPerStep } = training;
  const index = Math.min(Math.floor(rounds / roundsPerStep), steps.length - 1);
  const next = steps[index + 1];
  return {
    speed: steps[index]!,
    next: next === undefined ? null : { speed: next, rounds: roundsPerStep - (rounds % roundsPerStep) },
  };
}
