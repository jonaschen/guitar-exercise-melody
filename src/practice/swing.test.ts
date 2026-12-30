import { describe, expect, it } from 'vitest';
import { autoSwingRatio, swingTick } from './swing';

describe('swingTick', () => {
  it.each([
    [3.0, 720],
    [2.0, 640],
    [1.0, 480],
  ])('搖擺率 %f 時，反拍移到 %i', (ratio, expected) => {
    expect(swingTick(ratio)(480)).toBe(expected);
  });

  it('每一拍的反拍都移動，包含附點四分音符後的八分音符', () => {
    expect([480, 1440, 3840 + 2400].map(swingTick(3))).toEqual([720, 1680, 3840 + 2640]);
  });

  it('正拍與三連音不變', () => {
    const others = [0, 320, 640, 960, 1280, 1600, 3840];
    expect(others.map(swingTick(3))).toEqual(others);
  });

  it('結果一定是整數', () => {
    for (let tenths = 10; tenths <= 35; tenths++) expect(Number.isInteger(swingTick(tenths / 10)(480))).toBe(true);
  });
});

describe('autoSwingRatio', () => {
  it.each([
    [100, 3.0],
    [110, 2.75],
    [120, 2.5],
    [150, 2.2],
    [180, 2.0],
    [200, 1.8],
    [240, 1.5],
    [270, 1.25],
    [300, 1.0],
  ])('%i BPM 時是 %f', (tempo, ratio) => {
    expect(autoSwingRatio(tempo)).toBeCloseTo(ratio, 5);
  });

  it('低於 100 固定 3.0，高於 300 固定 1.0', () => {
    expect([30, 60, 99].map(autoSwingRatio)).toEqual([3, 3, 3]);
    expect([301, 400].map(autoSwingRatio)).toEqual([1, 1]);
  });
});
