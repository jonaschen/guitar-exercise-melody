import { positionsFor, type FretPosition, type FretRange, type MidiPitch } from '../domain/fretboard';

/**
 * 把音高換成弦與格。把位內彈不到其中任何一個音時回傳 null。
 *
 * 在 4 到 5 格的把位內，只有開放把位的 B3 有兩個位置，其餘的音都只有一個，
 * 所以選格數最小的即可：B3 用空弦，不必伸小指按第 4 格（設計規劃 5.5）。
 */
export function solveFingering(pitches: readonly MidiPitch[], frets: FretRange): FretPosition[] | null {
  const positions = pitches.map((pitch) => positionOf(pitch, frets));
  return positions.every((position) => position !== undefined) ? positions : null;
}

/** 一個音在把位內用哪個位置彈；彈不到時是 undefined。 */
export const positionOf = (pitch: MidiPitch, frets: FretRange): FretPosition | undefined =>
  positionsFor(pitch, frets).sort((a, b) => a.fret - b.fret)[0];
