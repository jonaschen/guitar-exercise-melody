import { describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../domain/exercise';
import { DEFAULT_SEED, DEFAULT_SETTINGS, ExerciseStudio } from './exerciseStudio';

function setUp() {
  const shown: Exercise[] = [];
  let seed = 100;
  const studio = new ExerciseStudio({ show: (exercise) => shown.push(exercise) }, () => seed++);
  return { studio, shown };
}

describe('ExerciseStudio', () => {
  it('一開始就顯示預設練習曲，每次開啟都相同', () => {
    const { studio, shown } = setUp();
    expect(shown).toHaveLength(1);
    expect(shown[0]!.request).toMatchObject({ ...DEFAULT_SETTINGS, seed: DEFAULT_SEED });
    expect(studio.getState()).toEqual({ exercise: shown[0], problem: null });
    expect(setUp().shown).toEqual(shown);
  });

  it('依設定產生新曲並顯示，每次使用新的 seed', () => {
    const { studio, shown } = setUp();
    const settings = { ...DEFAULT_SETTINGS, key: 'D', tempo: 65, barCount: 8 };
    studio.generate(settings);
    studio.generate(settings);
    expect(shown.slice(1).map(({ request }) => request.seed)).toEqual([100, 101]);
    expect(shown[1]!.request).toMatchObject(settings);
    expect(shown[1]!.bars).toHaveLength(8);
    expect(studio.getState().exercise).toBe(shown[2]);
  });

  it('無法產生時保留原本的譜並說明原因，下次成功後清除說明', () => {
    const { studio, shown } = setUp();
    studio.generate({ ...DEFAULT_SETTINGS, tempo: 200 });
    expect(shown).toHaveLength(1);
    expect(studio.getState()).toEqual({ exercise: shown[0], problem: expect.stringContaining('60–90') as string });
    studio.generate(DEFAULT_SETTINGS);
    expect(studio.getState()).toEqual({ exercise: shown[1], problem: null });
  });

  it('狀態改變時通知，取消後不再通知；沒改變時回傳同一個物件', () => {
    const { studio } = setUp();
    const listener = vi.fn();
    const unsubscribe = studio.onStateChange(listener);
    expect(studio.getState()).toBe(studio.getState());
    studio.generate(DEFAULT_SETTINGS);
    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
    studio.generate(DEFAULT_SETTINGS);
    expect(listener).toHaveBeenCalledOnce();
  });
});
