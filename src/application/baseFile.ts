import type { Accompaniment, GenreId } from '../domain/exercise';
import { majorScale, parseChord, type DegreeChord, type ScaleDegree } from '../domain/harmony';
import { barsOf, isComplete, lengthOf, MAX_PHRASE_BARS, obstacleTo, type Phrase, type PhraseNote, type PhrasePitch } from '../domain/phrase';
import { BAR_TICKS, TICKS_PER_QUARTER, type NoteValue } from '../domain/time';
import { GENRES } from '../generation/genres';

/** 檔案開頭用來辨認格式的欄位。 */
export const BASE_FORMAT = { format: 'guitar-exercise-base', version: 1 } as const;
const KEYS = ['C', 'G', 'D', 'A', 'E'];
const TEMPO = { min: 60, max: 140 };
const MAX_NAME = 30;

/** 匯入的基底：段落加上和弦與設定。 */
export type ExerciseBase = Omit<Phrase, 'id' | 'backing'> & Required<Pick<Phrase, 'backing'>>;

export type BaseFileResult = { ok: true; bases: ExerciseBase[] } | { ok: false; problems: string[] };

/**
 * 讀取由 AI 技能產生的基底，一個檔案可以有一首或多首。
 * 說明會原封不動貼回給 AI 修改，所以一次列出所有問題，並指出是哪一小節的哪個音。
 */
export function readBases(text: string): BaseFileResult {
  let data: unknown;
  try {
    data = JSON.parse(withoutFence(text));
  } catch {
    return { ok: false, problems: ['內容不是 JSON，請貼上完整的基底，由 { 開始到 } 結束'] };
  }
  const items: unknown[] = Array.isArray(data) ? data : [data];
  if (items.length === 0) return { ok: false, problems: ['檔案裡沒有基底'] };
  const read = items.map((item, index) => readBase(item, items.length > 1 ? `第 ${index + 1} 首：` : ''));
  const problems = read.flatMap((each) => each.problems);
  return problems.length > 0 ? { ok: false, problems } : { ok: true, bases: read.map(({ base }) => base!) };
}

/** 由聊天視窗複製時，常會連 Markdown 的程式碼標記一起選到。 */
const withoutFence = (text: string) =>
  (/```json\s*\n([\s\S]*?)```/.exec(text) ?? /```\s*\n([\s\S]*?)```/.exec(text))?.[1] ?? text;

type Fields = Record<string, unknown>;
const isObject = (data: unknown): data is Fields => typeof data === 'object' && data !== null && !Array.isArray(data);

function readBase(data: unknown, where: string): { base?: ExerciseBase; problems: string[] } {
  if (!isObject(data) || data['format'] !== BASE_FORMAT.format) {
    return { problems: [`${where}不是基底，format 要寫 "${BASE_FORMAT.format}"`] };
  }
  if (data['version'] !== BASE_FORMAT.version) return { problems: [`${where}只認得 version ${BASE_FORMAT.version}`] };
  const problems: string[] = [];
  const check = (isValid: boolean, problem: string) => {
    if (!isValid) problems.push(where + problem);
  };
  const { name, genre, key, tempo, accompaniment, bars } = data;
  check(typeof name === 'string' && name.trim() !== '' && name.trim().length <= MAX_NAME, `name 要有 1–${MAX_NAME} 個字`);
  const profile = GENRES[genre as GenreId];
  check(profile !== undefined, `genre 只能是 ${Object.keys(GENRES).join('、')}`);
  check(KEYS.includes(key as string), `key 只能是 ${KEYS.join('、')}（都是大調）`);
  check(
    Number.isInteger(tempo) && (tempo as number) >= TEMPO.min && (tempo as number) <= TEMPO.max,
    `tempo 要是 ${TEMPO.min}–${TEMPO.max} 的整數`,
  );
  const backings = Object.keys(profile?.accompaniments ?? { arpeggio: 0, strum: 0 });
  check(backings.includes(accompaniment as string), `accompaniment 在這個曲風只能是 ${backings.join('、')}`);

  const isLengthValid = Array.isArray(bars) && bars.length >= 1 && bars.length <= MAX_PHRASE_BARS;
  check(isLengthValid, `bars 要有 1–${MAX_PHRASE_BARS} 小節`);
  const chords: DegreeChord[] = [];
  const notes: PhraseNote[] = [];
  (isLengthValid ? (bars as unknown[]) : []).forEach((bar, index) => {
    const label = `${where}第 ${index + 1} 小節：`;
    const { chord, melody } = isObject(bar) ? bar : {};
    const readChord = KEYS.includes(key as string) ? toDegree(chord, key as string) : null;
    if (typeof readChord === 'string') problems.push(label + readChord);
    else if (readChord) chords.push(readChord);
    const line = readMelody(melody);
    if (Array.isArray(line)) notes.push(...line);
    else problems.push(label + line.problem);
  });
  if (problems.length > 0) return { problems };
  if (!isComplete(notes)) return { problems: [`${where}整首都是休止`] };
  return {
    problems,
    base: {
      name: (name as string).trim(),
      notes,
      backing: {
        genre: genre as GenreId, key: key as string, tempo: tempo as number, accompaniment: accompaniment as Accompaniment, chords,
      },
    },
  };
}

/** 和弦名稱換成第幾級，才能換到別的調。無法辨認時回傳說明。 */
function toDegree(symbol: unknown, key: string): DegreeChord | string {
  const scale = majorScale(key);
  try {
    const { root, quality } = parseChord(String(symbol));
    const degree = scale.indexOf(root) + 1;
    if (degree === 0) return `和弦 ${String(symbol)} 的根音不在 ${key} 大調內，只能用 ${scale.join('、')}`;
    return { degree: degree as ScaleDegree, quality };
  } catch {
    return `不認得和弦 ${String(symbol)}，種類只有大三（G）、小三（Gm）、G7、Gm7、Gmaj7、Gadd9`;
  }
}

const TOKEN = /^(?:(0)|([#b]?)([1-7])([',]?)):(1|2|4|8|16)([.t]?)$/;

/** 一小節的旋律，例如 `3:4 5:8 6:8 1':2`。 */
function readMelody(text: unknown): PhraseNote[] | { problem: string } {
  if (typeof text !== 'string' || text.trim() === '') return { problem: 'melody 要寫一小節的旋律，例如 "3:4 5:8 6:8 5:2"' };
  const notes: PhraseNote[] = [];
  for (const [index, token] of text.trim().split(/\s+/).entries()) {
    const note = toNote(token);
    if (!note) return { problem: `第 ${index + 1} 個音「${token}」寫法不對` };
    if (lengthOf(notes) === BAR_TICKS) return { problem: `第 ${index + 1} 個音「${token}」已超出 4 拍` };
    const obstacle = obstacleTo(notes, note.value);
    if (obstacle === 'barFull') return { problem: `加上第 ${index + 1} 個音「${token}」後超過 4 拍` };
    if (obstacle) return { problem: `第 ${index + 1} 個音「${token}」的位置不對：三連音要由正拍開始，三個一組` };
    notes.push(note);
  }
  const beats = lengthOf(notes) / TICKS_PER_QUARTER;
  return barsOf(notes).length === 1 && beats === 4 ? notes : { problem: `只有 ${Math.round(beats * 100) / 100} 拍，要剛好 4 拍` };
}

function toNote(token: string): PhraseNote | null {
  const [, rest, sign, degree, octave, base, extra] = TOKEN.exec(token.replaceAll('’', "'")) ?? [];
  if (base === undefined) return null;
  const value: NoteValue = { base: Number(base) as NoteValue['base'], dotted: extra === '.', triplet: extra === 't' };
  // 附點全音符超過一小節、附點十六分沒有格線可放；三連音只有八分
  if ((value.dotted && [1, 16].includes(value.base)) || (value.triplet && value.base !== 8)) return null;
  if (rest) return { value, pitch: null };
  return {
    value,
    pitch: {
      degree: Number(degree) as PhrasePitch['degree'],
      alter: sign === '#' ? 1 : sign === 'b' ? -1 : 0,
      octave: octave === "'" ? 1 : octave === ',' ? -1 : 0,
    },
  };
}
