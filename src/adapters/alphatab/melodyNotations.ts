import type { model } from '@coderline/alphatab';
import type { Notation } from '../../application/notation';
import { TRACK } from './toAlphaTex';

/** 決定旋律用哪幾種譜顯示，重新繪譜後生效。和弦固定用六線譜。 */
export function applyNotations(score: model.Score, shown: readonly Notation[]): void {
  const staff = score.tracks[TRACK.melody]!.staves[0]!;
  staff.showStandardNotation = shown.includes('standard');
  staff.showNumbered = shown.includes('numbered');
  staff.showTablature = shown.includes('tab');
}
