/** 時間一律是整數 tick，四分音符為 960（設計規劃 4.1）。 */
export type Tick = number;

export const TICKS_PER_QUARTER = 960;

/** MVP 只有 4/4 拍。 */
export const BAR_TICKS = TICKS_PER_QUARTER * 4;

export interface NoteValue {
  base: 1 | 2 | 4 | 8 | 16;
  dotted: boolean;
  triplet: boolean;
}

/** 依序排列，自動算出每個事件的起點。 */
export function inSequence<T extends { value: NoteValue }>(events: readonly T[]): (T & { start: Tick })[] {
  let next = 0;
  return events.map((event) => {
    const start = next;
    next += durationOf(event.value);
    return { ...event, start };
  });
}

export function durationOf({ base, dotted, triplet }: NoteValue): Tick {
  const plain = BAR_TICKS / base;
  const withDot = dotted ? (plain * 3) / 2 : plain;
  return triplet ? (withDot * 2) / 3 : withDot;
}
