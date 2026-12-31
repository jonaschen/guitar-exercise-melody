import type { NoteValue } from '../../domain/time';
import type { RhythmStep } from '../genreProfile';

/** 寫節奏型用的簡寫，讓一小節看起來像一行譜。 */
const plain = (base: NoteValue['base']): NoteValue => ({ base, dotted: false, triplet: false });
const note = (value: NoteValue): RhythmStep => ({ value, rest: false });
const rest = (value: NoteValue): RhythmStep => ({ value, rest: true });

export const [half, quarter, eighth] = [plain(2), plain(4), plain(8)];

/** 全、二分、四分、八分、十六分音符 */
export const [w, h, q, e, s] = [note(plain(1)), note(half), note(quarter), note(eighth), note(plain(16))];
/** 附點四分、附點八分音符 */
export const [qd, ed] = [note({ ...quarter, dotted: true }), note({ ...eighth, dotted: true })];
/** 八分三連音中的一個音，三個一拍 */
export const t = note({ ...eighth, triplet: true });
/** 二分、四分休止符 */
export const [hr, qr] = [rest(half), rest(quarter)];
