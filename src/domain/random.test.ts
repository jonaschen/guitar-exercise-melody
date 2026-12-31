import { describe, expect, it } from 'vitest';
import { pick, seededRandom } from './random';

const take = (seed: number, count: number) => {
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => random());
};

describe('seededRandom', () => {
  it('相同 seed 得到相同的序列，不同 seed 不同', () => {
    expect(take(7, 20)).toEqual(take(7, 20));
    expect(take(7, 20)).not.toEqual(take(8, 20));
  });

  it('數值平均分布在 0 以上、未滿 1', () => {
    const values = take(1, 10_000);
    expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
    const buckets = Array.from({ length: 10 }, (_, i) => values.filter((v) => Math.floor(v * 10) === i).length);
    buckets.forEach((count) => {
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    });
  });

  it('連續的 seed，第一個值也不會集中在一起', () => {
    const firsts = Array.from({ length: 1000 }, (_, seed) => take(seed, 1)[0]!);
    const low = firsts.filter((value) => value < 0.5).length;
    expect(low).toBeGreaterThan(430);
    expect(low).toBeLessThan(570);
  });
});

describe('pick', () => {
  it('依亂數選出其中一項，兩端都選得到', () => {
    expect(pick(['a', 'b', 'c'], () => 0)).toBe('a');
    expect(pick(['a', 'b', 'c'], () => 0.5)).toBe('b');
    expect(pick(['a', 'b', 'c'], () => 0.999)).toBe('c');
  });

  it('沒有項目可選時會說明', () => {
    expect(() => pick([], () => 0)).toThrow('沒有');
  });
});
