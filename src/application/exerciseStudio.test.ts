import { describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../domain/exercise';
import { DEFAULT_SEED, DEFAULT_SETTINGS, ExerciseStudio, parseSeed, settingsChanged, withinOptions } from './exerciseStudio';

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

  it('指定編號時，相同設定得到同一首', () => {
    const { studio, shown } = setUp();
    const settings = { ...DEFAULT_SETTINGS, key: 'A' };
    studio.generate(settings);
    studio.generate(settings);
    studio.generate(settings, 100);
    expect(shown[3]).toEqual(shown[1]);
    expect(shown[3]).not.toEqual(shown[2]);
  });

  it('無法產生時保留原本的譜並說明原因，下次成功後清除說明', () => {
    const { studio, shown } = setUp();
    studio.generate({ ...DEFAULT_SETTINGS, tempo: 200 });
    expect(shown).toHaveLength(1);
    expect(studio.getState()).toEqual({ exercise: shown[0], problem: expect.stringContaining('60–90') as string });
    studio.generate(DEFAULT_SETTINGS);
    expect(studio.getState()).toEqual({ exercise: shown[1], problem: null });
  });

  it('把位無法產生時，保留原本的譜並說明原因', () => {
    const { studio, shown } = setUp();
    studio.generate({ ...DEFAULT_SETTINGS, position: 'fret5' });
    expect(shown).toHaveLength(1);
    expect(studio.getState()).toEqual({ exercise: shown[0], problem: expect.stringContaining('把位') as string });
  });

  it('改練使用者的段落，用同樣的設定伴奏；彈不到時保留原本的譜', () => {
    const { studio, shown } = setUp();
    const pitch = { degree: 5, alter: 0, octave: 0 } as const;
    const value = { base: 2, dotted: false, triplet: false } as const;
    studio.showPhrase({ id: 1, name: '副歌', notes: [{ value, pitch }, { value, pitch: null }] }, { ...DEFAULT_SETTINGS, key: 'D' });
    expect(shown[1]).toMatchObject({ phraseName: '副歌', request: { key: 'D', barCount: 1 } });
    studio.showPhrase({ id: 1, name: '太寬', notes: [-1, 1].map((octave) => ({ value, pitch: { ...pitch, degree: octave < 0 ? 1 : 7, octave: octave as 1 } })) }, DEFAULT_SETTINGS);
    expect(shown).toHaveLength(2);
    expect(studio.getState()).toEqual({ exercise: shown[1], problem: expect.stringContaining('音域太寬') as string });
  });

  it('參考段落產生新曲：節奏照段落，段落之後改變也不影響這首', () => {
    const { studio, shown } = setUp();
    const value = { base: 2, dotted: false, triplet: false } as const;
    const notes = [1, 3].map((degree) => ({ value, pitch: { degree: degree as 1, alter: 0, octave: 0 } as const }));
    studio.generate({ ...DEFAULT_SETTINGS, reference: { name: '副歌', notes, likeness: 'rhythm' } });
    expect(shown[1]!.request.reference?.name).toBe('副歌');
    expect(shown[1]!.bars.map(({ melody }) => melody.map((event) => event.value.base))).toEqual(Array(4).fill([2, 2]));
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

describe('withinOptions', () => {
  it('換成固定七和弦的曲風或沒有封閉和弦、高把位與圓滑音的程度時，改成可選的，調也依改過的按法決定', () => {
    const barre = { ...DEFAULT_SETTINGS, level: 'intermediate', key: 'C', chordVoicing: 'barre', position: 'fret7', melodyGoal: 'legato' } as const;
    expect(withinOptions(barre)).toEqual(barre);
    expect(withinOptions({ ...barre, level: 'beginner' })).toEqual({
      ...barre,
      level: 'beginner',
      chordVoicing: 'open',
      position: 'open',
      melodyGoal: 'none',
      key: 'G',
    });
    expect(withinOptions({ ...barre, genre: 'jazz' })).toEqual({ ...barre, genre: 'jazz', chordColor: 'seventh', accompaniment: 'strum' });
  });

  it('換回速度較慢的程度時，超出的速度改成最快的，其餘保留', () => {
    const settings = { ...DEFAULT_SETTINGS, key: 'A', tempo: 130 };
    expect(withinOptions({ ...settings, level: 'intermediate' })).toEqual({ ...settings, level: 'intermediate' });
    expect(withinOptions(settings)).toEqual({ ...settings, tempo: 90 });
  });
});

describe('settingsChanged', () => {
  it('依面板的順序列出不同的設定', () => {
    const wanted = { ...DEFAULT_SETTINGS, position: 'fret7', chordVoicing: 'barre', key: 'C', tempo: 130 } as const;
    expect(settingsChanged(wanted, withinOptions(wanted))).toEqual(['chordVoicing', 'position', 'key', 'tempo']);
    expect(settingsChanged(DEFAULT_SETTINGS, withinOptions(DEFAULT_SETTINGS))).toEqual([]);
  });
});

describe('parseSeed', () => {
  it.each([
    ['0', 0],
    ['48213', 48213],
    ['99999', 99999],
    [' 77 ', 77],
    ['４８２１３', 48213], // 中文輸入法的全形數字
  ])('「%s」是編號 %d', (text, seed) => {
    expect(parseSeed(text)).toBe(seed);
  });

  it.each(['', ' ', '100000', '-1', '1.5', '1e3', 'abc'])('「%s」不是編號', (text) => {
    expect(parseSeed(text)).toBeNull();
  });
});
