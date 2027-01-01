import { describe, expect, it } from 'vitest';
import { DEFAULT_TRAINING, progressAfter, speedSteps, type SpeedTraining } from './speedSteps';

const bpms = (training: Partial<SpeedTraining>, tempo = 80) =>
  speedSteps({ ...DEFAULT_TRAINING, ...training }, tempo).map((speed) => Math.round(speed * tempo * 1000) / 1000);

describe('漸進升速', () => {
  it('由起始速度每次加固定的 BPM，最後剛好是目標', () => {
    expect(bpms({})).toEqual([60, 64, 68, 72, 76, 80]);
    expect(bpms({ from: 0.5, to: 1.2, step: 10 })).toEqual([40, 50, 60, 70, 80, 90, 96]);
    expect(bpms({ from: 1, to: 1 })).toEqual([80]);
  });

  it('曲子的速度不同時，用相同的倍率換算，仍是整數 BPM', () => {
    expect(bpms({ step: 6 }, 73)).toEqual([55, 61, 67, 73]);
  });

  it('固定階梯是 50% → 75% → 100%', () => {
    expect(speedSteps({ ...DEFAULT_TRAINING, mode: 'stairs' }, 73)).toEqual([0.5, 0.75, 1]);
  });

  it('預設每 2 輪加一次，到達目標後停在目標速度', () => {
    const after = (rounds: number) => progressAfter(rounds, DEFAULT_TRAINING, 80);
    expect([0, 1, 2, 3, 4].map((rounds) => after(rounds).speed * 80)).toEqual([60, 60, 64, 64, 68]);
    expect(after(0).next).toEqual({ speed: 0.8, rounds: 2 });
    expect(after(3).next).toEqual({ speed: 0.85, rounds: 1 });
    for (const rounds of [10, 11, 500]) expect(after(rounds)).toEqual({ speed: 1, next: null });
  });
});
