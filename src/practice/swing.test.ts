import { describe, expect, it } from 'vitest';
import { swingTick } from './swing';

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
