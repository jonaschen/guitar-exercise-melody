import { describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../domain/exercise';
import { generateExercise } from '../generation/generateExercise';
import { FeelGuide } from './feelGuide';
import { DEFAULT_FEEL, plannerFor, type PracticeFeel } from './practice';

function song(genre: 'pop' | 'blues'): Exercise {
  const result = generateExercise({
    genre, level: 'beginner', key: 'A', tempo: 80, barCount: genre === 'pop' ? 4 : 12, seed: 1,
    chordVoicing: 'open', chordColor: 'triad', position: 'open', melodyGoal: 'none',
  });
  if (!result.ok) throw new Error(result.reason);
  return result.exercise;
}
const eighths = { mode: 'eighths', accentFirstBeat: true } as const;

describe('plannerFor', () => {
  it('搖擺的曲子，譜上的反拍與反拍的節拍器聲一起平移', () => {
    const { clicks, toPlaybackTick } = plannerFor({ metronome: eighths, swingRatio: 3 })(song('blues'));
    expect(toPlaybackTick(480)).toBe(720);
    expect(clicks.slice(0, 4).map(({ tick }) => tick)).toEqual([0, 720, 960, 1680]);
    expect(clicks).toHaveLength(12 * 8);
  });

  it('直拍的曲子不受搖擺率影響', () => {
    const { clicks, toPlaybackTick } = plannerFor({ metronome: eighths, swingRatio: 3 })(song('pop'));
    expect(toPlaybackTick(480)).toBe(480);
    expect(clicks.slice(0, 4).map(({ tick }) => tick)).toEqual([0, 480, 960, 1440]);
  });
});

describe('FeelGuide', () => {
  it('分別改節拍器與搖擺率時，另一項保留', () => {
    const player = { apply: vi.fn<PracticeFeel['apply']>() };
    const guide = new FeelGuide(player);
    const latest = () => player.apply.mock.lastCall![0](song('blues'));
    expect(guide.swingRatio).toBe(DEFAULT_FEEL.swingRatio);
    guide.setSwingRatio(3);
    guide.setMetronome({ mode: 'backbeat', accentFirstBeat: true });
    expect(guide.swingRatio).toBe(3);
    expect(latest().toPlaybackTick(480)).toBe(720);
    expect(latest().clicks.slice(0, 2).map(({ tick }) => tick)).toEqual([960, 2880]);
    guide.setSwingRatio(1);
    expect(latest().toPlaybackTick(480)).toBe(480);
    expect(latest().clicks[0]!.tick).toBe(960);
  });
});
