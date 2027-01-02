import { useMemo, useSyncExternalStore } from 'react';
import { fretboardAt, SHOWN_FRETS } from '../application/fretboard';
import type { PlaybackPosition } from '../application/ports';
import type { Exercise } from '../domain/exercise';
import type { FretPosition } from '../domain/fretboard';

const FRET = 72;
const STRING = 24;
const LEFT = 48; // 琴枕左邊留給空弦
const TOP = 16;
const NECK = { width: FRET * SHOWN_FRETS.max, height: STRING * 5 };
const SIZE = { width: LEFT + NECK.width + 12, height: TOP + NECK.height + 36 };
const INLAYS = [3, 5, 7, 9, 12];
const STRINGS = [1, 2, 3, 4, 5, 6];

/** 第 1 弦在上面，和六線譜相同。按弦的位置在兩格中間，空弦在琴枕外。 */
const placeOf = ({ string, fret }: FretPosition) => ({
  cx: fret === 0 ? LEFT - 24 : LEFT + (fret - 0.5) * FRET,
  cy: TOP + (string - 1) * STRING,
});

/** 播放時標出正在彈的弦格，淡色是當下和弦的組成音。 */
export function Fretboard({ exercise, position }: { exercise: Exercise; position: PlaybackPosition }) {
  const tick = useSyncExternalStore(
    (listener) => position.onPositionChange(listener),
    () => position.getPosition(),
  );
  const { chord, tones, note } = useMemo(() => fretboardAt(exercise, tick), [exercise, tick]);
  const playing = note ? `第 ${note.string} 弦${note.fret === 0 ? '空弦' : `第 ${note.fret} 格`}` : '休止';

  return (
    <figure className="fretboard">
      <svg viewBox={`0 0 ${SIZE.width} ${SIZE.height}`} role="img" aria-label={`指板：${chord} 和弦，${playing}`}>
        {Array.from({ length: SHOWN_FRETS.max + 1 }, (_, fret) => (
          <line key={fret} className={fret === 0 ? 'nut' : 'fret'} x1={LEFT + fret * FRET} x2={LEFT + fret * FRET} y1={TOP} y2={TOP + NECK.height} />
        ))}
        {STRINGS.map((string) => (
          <line
            key={string}
            className="string"
            strokeWidth={0.8 + string * 0.3}
            x1={LEFT}
            x2={LEFT + NECK.width}
            y1={TOP + (string - 1) * STRING}
            y2={TOP + (string - 1) * STRING}
          />
        ))}
        {INLAYS.map((fret) => (
          <text key={fret} x={LEFT + (fret - 0.5) * FRET} y={SIZE.height - 4}>
            {fret}
          </text>
        ))}
        {tones.map(({ isRoot, ...tone }) => (
          <circle key={`${tone.string}-${tone.fret}`} className={isRoot ? 'tone root' : 'tone'} r={8} {...placeOf(tone)} />
        ))}
        {note && <circle className="playing" data-place={`${note.string}-${note.fret}`} r={11} {...placeOf(note)} />}
      </svg>
      <figcaption>
        <strong>{chord}</strong>
        <span className="key playing">正在彈</span>
        <span className="key root">根音</span>
        <span className="key tone">其他和弦音</span>
      </figcaption>
    </figure>
  );
}
