import type { Accompaniment, GenreId } from '../domain/exercise';
import { majorScale, parseChord, pitchClassOf, type DegreeChord, type ScaleDegree } from '../domain/harmony';
import { isComplete, lengthOf, MAX_PHRASE_BARS, obstacleTo, semitonesOf, type Phrase, type PhraseNote, type PhrasePitch } from '../domain/phrase';
import { BAR_TICKS, TICKS_PER_QUARTER, type NoteValue } from '../domain/time';
import { GENRES } from '../generation/genres';
import { findItems } from './baseText';

/** 檔案開頭用來辨認格式的欄位。 */
export const BASE_FORMAT = { format: 'guitar-exercise-base', version: 1 } as const;
const KEYS = ['C', 'G', 'D', 'A', 'E'];
const TEMPO = { min: 60, max: 140 };
const MAX_NAME = 30;

/** 匯入的基底：段落加上和弦與設定。 */
export type ExerciseBase = Omit<Phrase, 'id' | 'backing'> & Required<Pick<Phrase, 'backing'>>;

export type BaseFileResult = { ok: true; bases: ExerciseBase[] } | { ok: false; problems: string[] };

/** 一次最多列出幾個問題，太多時貼回給 AI 反而看不清楚。 */
const MAX_PROBLEMS = 20;

/**
 * 讀取由 AI 技能產生的基底，內容可以有一首或多首，也可以夾著說明文字。
 * 看得出原意的寫法直接接受；其餘的說明會原封不動貼回給 AI 修改，所以一次列出所有問題，並指出是哪一小節的哪個音。
 */
export function readBases(text: string): BaseFileResult {
  const { items, isBroken } = findItems(text);
  if (isBroken) return { ok: false, problems: ['內容不完整，或不是正確的 JSON。請重新複製整份基底，由最前面的 { 到最後的 }；仍不行時，請 AI 重新輸出'] };
  if (items.length === 0) return { ok: false, problems: [`找不到基底。內容要是 JSON，有 "format": "${BASE_FORMAT.format}" 與 "bars"`] };
  const read = items.map((item, index) => readBase(item, items.length > 1 ? `第 ${index + 1} 首：` : ''));
  const problems = read.flatMap((each) => each.problems);
  if (problems.length === 0) return { ok: true, bases: read.map(({ base }) => base!) };
  const more = problems.length - MAX_PROBLEMS;
  return { ok: false, problems: more > 0 ? [...problems.slice(0, MAX_PROBLEMS), `還有 ${more} 個問題，先修正以上的`] : problems };
}

type Fields = Record<string, unknown>;
const isObject = (data: unknown): data is Fields => typeof data === 'object' && data !== null && !Array.isArray(data);

function readBase(data: Fields, where: string): { base?: ExerciseBase; problems: string[] } {
  // 漏寫 format 或 version 時，有 bars 就看得出是基底
  if ((data['format'] ?? BASE_FORMAT.format) !== BASE_FORMAT.format) {
    return { problems: [`${where}不是基底，format 要寫 "${BASE_FORMAT.format}"`] };
  }
  if (Number(data['version'] ?? BASE_FORMAT.version) !== BASE_FORMAT.version) {
    return { problems: [`${where}只認得 version ${BASE_FORMAT.version}。如果技能比網站新，請先更新網站`] };
  }
  const problems: string[] = [];
  const check = (isValid: boolean, problem: string) => {
    if (!isValid) problems.push(where + problem);
  };
  const { bars } = data;
  const name = typeof data['name'] === 'string' ? data['name'].replace(/\s+/g, ' ').trim() : '';
  check(name !== '' && name.length <= MAX_NAME, `name 要有 1–${MAX_NAME} 個字`);
  const genre = toGenre(data['genre']);
  check(genre !== undefined, `genre 只能是 ${Object.keys(GENRES).join('、')}`);
  const { key, problem: keyProblem } = toKey(data['key']);
  if (keyProblem) check(false, keyProblem);
  const tempo = toTempo(data['tempo']);
  check(tempo >= TEMPO.min && tempo <= TEMPO.max, `tempo 要是 ${TEMPO.min}–${TEMPO.max} 的整數`);
  const backings = Object.keys(genre ? GENRES[genre]!.accompaniments : { arpeggio: 0, strum: 0 }) as Accompaniment[];
  const accompaniment = toAccompaniment(data['accompaniment'], backings);
  check(accompaniment !== undefined, `accompaniment 在這個曲風只能是 ${backings.join('、')}`);

  const isLengthValid = Array.isArray(bars) && bars.length >= 1 && bars.length <= MAX_PHRASE_BARS;
  check(isLengthValid, `bars 要有 1–${MAX_PHRASE_BARS} 小節`);
  const chords: DegreeChord[] = [];
  const notes: PhraseNote[] = [];
  (isLengthValid ? (bars as unknown[]) : []).forEach((bar, index) => {
    const label = `${where}第 ${index + 1} 小節：`;
    const { chord, melody } = isObject(bar) ? bar : {};
    const readChord = key ? toDegree(chord, key) : null;
    if (typeof readChord === 'string') problems.push(label + readChord);
    else if (readChord) chords.push(readChord);
    const line = readMelody(melody);
    if (!Array.isArray(line)) problems.push(label + line.problem);
    else if (spanOf(line) > MAX_BAR_SPAN) problems.push(`${label}最高與最低音差了 ${spanOf(line)} 個半音，一個把位彈不到，請縮到 ${MAX_BAR_SPAN} 以內`);
    else notes.push(...line);
  });
  if (problems.length > 0) return { problems };
  if (!isComplete(notes)) return { problems: [`${where}整首都是休止`] };
  return { problems, base: { name, notes, backing: { genre: genre!, key: key!, tempo, accompaniment: accompaniment!, chords } } };
}

/** 不分大小寫，也接受畫面上的中文名稱。 */
const GENRE_NAMES: Record<string, GenreId> = { 流行: 'pop', 藍調: 'blues', 爵士: 'jazz' };
const ACCOMPANIMENT_NAMES: Record<string, Accompaniment> = { 分解和弦: 'arpeggio', 刷奏: 'strum' };
const wordOf = (data: unknown) => (typeof data === 'string' ? data.normalize('NFKC').trim() : '');

function toGenre(data: unknown): GenreId | undefined {
  const word = wordOf(data).toLowerCase();
  return (Object.hasOwn(GENRE_NAMES, word) ? GENRE_NAMES[word] : undefined) ?? (Object.keys(GENRES) as GenreId[]).find((genre) => genre === word);
}

/** 沒寫時用曲風預設的；曲風只有一種伴奏時，寫什麼都只能是它。 */
function toAccompaniment(data: unknown, backings: readonly Accompaniment[]): Accompaniment | undefined {
  if (data === undefined || data === null || backings.length === 1) return backings[0];
  const word = wordOf(data).toLowerCase();
  return backings.find((each) => each === (Object.hasOwn(ACCOMPANIMENT_NAMES, word) ? ACCOMPANIMENT_NAMES[word] : word));
}

/** 小調的旋律以哪個音為「1」不明確，不能猜，只提示該改成哪個大調。 */
function toKey(data: unknown): { key?: string; problem?: string } {
  const word = wordOf(data).replaceAll('♯', '#').replaceAll('♭', 'b');
  const [, letter, sign, mode] = /^([A-Ga-g])([#b]?)\s*(.*)$/.exec(word) ?? [];
  const tonic = letter && letter.toUpperCase() + sign;
  if (tonic && /^(m|min|minor|小調)$/.test(mode!)) {
    const relative = KEYS.find((each) => pitchClassOf(each) === (pitchClassOf(tonic) + 3) % 12);
    return { problem: `key 只能是大調，不支援 ${tonic} 小調。${relative ? `請改成 ${relative}，和弦不變，簡譜的 1 改以 ${relative} 為準` : `可用的有 ${KEYS.join('、')}`}` };
  }
  if (tonic && KEYS.includes(tonic) && /^(major|maj|大調|調)?$/i.test(mode!)) return { key: tonic };
  return { problem: `key 只能是 ${KEYS.join('、')}（都是大調）` };
}

/** 讀不出來時是 NaN。 */
const toTempo = (data: unknown): number =>
  typeof data === 'number' ? Math.round(data) : Math.round(Number(/^(\d+(?:\.\d+)?)\s*(?:bpm)?$/i.exec(wordOf(data))?.[1]));

/**
 * 開放把位是 29 個連續的半音。一小節在這個範圍內時，不論移到哪個調，
 * 都有一個八度彈得到（29 - 12 = 17）。
 */
const MAX_BAR_SPAN = 17;
function spanOf(notes: readonly PhraseNote[]): number {
  const pitches = notes.flatMap(({ pitch }) => (pitch ? [semitonesOf(pitch)] : []));
  return pitches.length === 0 ? 0 : Math.max(...pitches) - Math.min(...pitches);
}

/** 和弦名稱換成第幾級，才能換到別的調。無法辨認時回傳說明。 */
function toDegree(symbol: unknown, key: string): DegreeChord | string {
  const scale = majorScale(key);
  const written = typeof symbol === 'string' ? symbol.trim() : '';
  try {
    const { root, quality } = parseChord(standardChord(written));
    // 同音異名，例如 D 調的 Gb，就是 F#
    const degree = scale.findIndex((name) => pitchClassOf(name) === pitchClassOf(root)) + 1;
    if (degree === 0) return `和弦 ${written} 的根音不在 ${key} 大調內，只能用 ${scale.join('、')}`;
    return { degree: degree as ScaleDegree, quality };
  } catch {
    return `不認得和弦「${written}」。每小節一個，種類只有大三（G）、小三（Gm）、G7、Gm7、Gmaj7、Gadd9`;
  }
}

/** 同一種和弦常見的其他寫法。 */
const SUFFIXES: readonly (readonly [RegExp, string])[] = [
  [/^(?:maj|M|major)$/, ''],
  [/^(?:min|mi|-|minor)$/, 'm'],
  [/^(?:M|Maj|ma|[△Δ∆])7$|^[△Δ∆]$/, 'maj7'],
  [/^(?:min|mi|-)7$/, 'm7'],
  [/^dom7$/, '7'],
  [/^\(?(?:add9|Add9|add2)\)?$/, 'add9'],
];

function standardChord(symbol: string): string {
  const [, letter = '', sign = '', suffix = ''] =
    /^([A-Ga-g])([#b]?)(.*)$/.exec(symbol.normalize('NFKC').replaceAll('♯', '#').replaceAll('♭', 'b')) ?? [];
  return letter.toUpperCase() + sign + (SUFFIXES.find(([pattern]) => pattern.test(suffix))?.[1] ?? suffix);
}

const TOKEN = /^(?:([0rR])|([#b]?)([1-7])([#b]?)([',]?)):(1|2|4|8|16)([.tT]?)$/;

/** 分成一個一個音。逗號是低八度，但在時值後面的一定是分隔；小節線沒有意義。 */
const tokensOf = (text: string): string[] =>
  text
    .normalize('NFKC')
    .replace(/[‘’′ʹʼ`´]/g, "'")
    .replaceAll('♯', '#')
    .replaceAll('♭', 'b')
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, '')
    .replace(/[|｜]/g, ' ')
    .replace(/\s*:\s*/g, ':')
    .replace(/(:\d+)[·•]/g, '$1.')
    .replace(/(:\d+[.tT]?)[,;、]/g, '$1 ')
    .trim()
    .split(/\s+/);

/** 一小節的旋律，例如 `3:4 5:8 6:8 1':2`。 */
function readMelody(data: unknown): PhraseNote[] | { problem: string } {
  const text = Array.isArray(data) ? data.join(' ') : data;
  if (typeof text !== 'string' || text.trim() === '') return { problem: 'melody 要寫一小節的旋律，例如 "3:4 5:8 6:8 5:2"' };
  const notes: PhraseNote[] = [];
  for (const [index, token] of tokensOf(text).entries()) {
    const note = toNote(token);
    if (!note) return { problem: `第 ${index + 1} 個音「${token}」寫法不對，要像 5:8、b7:4.、1':2、6,:4、0:4` };
    if (lengthOf(notes) === BAR_TICKS) return { problem: `第 ${index + 1} 個音「${token}」已超出 4 拍` };
    const obstacle = obstacleTo(notes, note.value);
    if (obstacle === 'barFull') return { problem: `加上第 ${index + 1} 個音「${token}」後超過 4 拍` };
    if (obstacle) return { problem: `第 ${index + 1} 個音「${token}」的位置不對：三連音要由正拍開始，三個一組` };
    notes.push(note);
  }
  const beats = lengthOf(notes) / TICKS_PER_QUARTER;
  return beats === 4 ? notes : { problem: `只有 ${Math.round(beats * 100) / 100} 拍，要剛好 4 拍` };
}

function toNote(token: string): PhraseNote | null {
  const [, rest, before, degree, after, octave, base, extra] = TOKEN.exec(token) ?? [];
  if (base === undefined || (before && after)) return null;
  const sign = before || after;
  const value: NoteValue = { base: Number(base) as NoteValue['base'], dotted: extra === '.', triplet: extra?.toLowerCase() === 't' };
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
