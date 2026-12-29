/** 每次呼叫得到一個 0 以上、未滿 1 的數。由外部注入，測試才能重現。 */
export type Random = () => number;

/** 相同 seed 得到相同的序列（mulberry32 演算法）。 */
export function seededRandom(seed: number): Random {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

export function pick<T>(items: readonly T[], random: Random): T {
  if (items.length === 0) throw new RangeError('沒有項目可選');
  return items[Math.floor(random() * items.length)]!;
}
