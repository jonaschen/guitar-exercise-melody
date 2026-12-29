import { describe, expect, it } from 'vitest';
import { durationOf, type NoteValue } from './time';

const value = (base: NoteValue['base'], extra: Partial<NoteValue> = {}): NoteValue => ({
  base,
  dotted: false,
  triplet: false,
  ...extra,
});

describe('durationOf', () => {
  // 設計規劃 4.1 的表
  it.each([
    ['全音符', value(1), 3840],
    ['二分音符', value(2), 1920],
    ['四分音符', value(4), 960],
    ['八分音符', value(8), 480],
    ['十六分音符', value(16), 240],
    ['附點四分', value(4, { dotted: true }), 1440],
    ['附點八分', value(8, { dotted: true }), 720],
    ['八分三連音', value(8, { triplet: true }), 320],
  ])('%s', (_name, noteValue, ticks) => {
    expect(durationOf(noteValue)).toBe(ticks);
  });
});
