// 由 npm run skill 產生，請勿直接修改。原始碼在 tools/validateBase.ts
import { readFileSync } from "node:fs";
import { argv, exit, stdout } from "node:process";
// src/domain/harmony.ts
var LETTERS = [
	"C",
	"D",
	"E",
	"F",
	"G",
	"A",
	"B"
];
var LETTER_PITCHES = [
	0,
	2,
	4,
	5,
	7,
	9,
	11
];
var ACCIDENTALS = {
	"": 0,
	"#": 1,
	b: -1
};
var MAJOR_SCALE_STEPS = [
	0,
	2,
	4,
	5,
	7,
	9,
	11
];
var CHORDS = {
	major: {
		suffix: "",
		intervals: [
			0,
			4,
			7
		]
	},
	minor: {
		suffix: "m",
		intervals: [
			0,
			3,
			7
		]
	},
	dominant7: {
		suffix: "7",
		intervals: [
			0,
			4,
			7,
			10
		]
	},
	minor7: {
		suffix: "m7",
		intervals: [
			0,
			3,
			7,
			10
		]
	},
	major7: {
		suffix: "maj7",
		intervals: [
			0,
			4,
			7,
			11
		]
	},
	add9: {
		suffix: "add9",
		intervals: [
			0,
			4,
			7,
			2
		]
	}
};
Object.keys(CHORDS);
var wrap = (semitones) => (semitones % 12 + 12) % 12;
function pitchClassOf(noteName) {
	const letter = LETTER_PITCHES[LETTERS.indexOf(noteName.charAt(0))];
	const accidental = ACCIDENTALS[noteName.slice(1)];
	if (letter === void 0 || accidental === void 0) throw new RangeError(`不是音名：${noteName}`);
	return wrap(letter + accidental);
}
/** 大調的七個音名。每個字母各用一次，所以 G 調的第七音是 F#，不是 Gb。 */
function majorScale(key) {
	const tonic = pitchClassOf(key);
	const firstLetter = LETTERS.indexOf(key.charAt(0));
	return MAJOR_SCALE_STEPS.map((step, index) => {
		const letter = LETTERS[(firstLetter + index) % LETTERS.length];
		const target = wrap(tonic + step);
		const accidental = Object.keys(ACCIDENTALS).find((sign) => pitchClassOf(letter + sign) === target);
		if (accidental === void 0) throw new RangeError(`不支援的調：${key}`);
		return letter + accidental;
	});
}
var chordSymbol = ({ root, quality }) => root + CHORDS[quality].suffix;
/** 由和弦名稱還原，是 chordSymbol 的反向。 */
function parseChord(symbol) {
	const [, root, suffix] = /^([A-G][#b]?)(.*)$/.exec(symbol) ?? [];
	const quality = Object.keys(CHORDS).find((name) => CHORDS[name].suffix === suffix);
	if (root === void 0 || quality === void 0) throw new RangeError(`不認得的和弦：${symbol}`);
	return {
		root,
		quality
	};
}
/** 和弦的組成音，由根音開始。 */
var chordTones = ({ root, quality }) => CHORDS[quality].intervals.map((interval) => wrap(pitchClassOf(root) + interval));
/** MVP 只有 4/4 拍。 */
var BAR_TICKS = 3840;
/** 依序排列，自動算出每個事件的起點。 */
function inSequence(events) {
	let next = 0;
	return events.map((event) => {
		const start = next;
		next += durationOf(event.value);
		return {
			...event,
			start
		};
	});
}
function durationOf({ base, dotted, triplet }) {
	const plain = BAR_TICKS / base;
	const withDot = dotted ? plain * 3 / 2 : plain;
	return triplet ? withDot * 2 / 3 : withDot;
}
var SCALE_STEPS = [
	0,
	2,
	4,
	5,
	7,
	9,
	11
];
/** 十六分音符，也就是三連音以外最細的格線 */
var FINEST = 240;
var TRIPLET = 320;
/** 比中間的主音高幾個半音。 */
var semitonesOf = ({ degree, alter, octave }) => SCALE_STEPS[degree - 1] + alter + 12 * octave;
var lengthOf$1 = (notes) => notes.reduce((sum, { value }) => sum + durationOf(value), 0);
/** 依小節分開；最後一小節可能還沒填滿。 */
function barsOf(notes) {
	const bars = [];
	let start = 0;
	for (const note of notes) {
		if (start % 3840 === 0) bars.push([]);
		bars.at(-1).push(note);
		start += durationOf(note.value);
	}
	return bars;
}
function obstacleTo(notes, value) {
	const length = lengthOf$1(notes);
	if (length >= 122880) return "phraseFull";
	const inBeat = length % 960;
	if (value.triplet && inBeat % TRIPLET !== 0) return "tripletOffBeat";
	if (!value.triplet && inBeat % FINEST !== 0) return "finishTriplet";
	return durationOf(value) > 3840 - length % 3840 ? "barFull" : null;
}
/** 每小節都填滿、至少有一個音，才能演奏與保存。 */
var isComplete = (notes) => lengthOf$1(notes) % 3840 === 0 && notes.some(({ pitch }) => pitch !== null);
var plain$2 = (base, triplet = false) => ({
	base,
	dotted: false,
	triplet
});
[
	1,
	2,
	4,
	8,
	16
].map((base) => plain$2(base));
// src/generation/genres/notation.ts
/** 寫節奏型用的簡寫，讓一小節看起來像一行譜。 */
var plain$1 = (base) => ({
	base,
	dotted: false,
	triplet: false
});
var note = (value) => ({
	value,
	rest: false
});
var rest = (value) => ({
	value,
	rest: true
});
var [half, quarter$1, eighth$1] = [
	plain$1(2),
	plain$1(4),
	plain$1(8)
];
/** 全、二分、四分、八分、十六分音符 */
var [w, h, q, e, s] = [
	note(plain$1(1)),
	note(half),
	note(quarter$1),
	note(eighth$1),
	note(plain$1(16))
];
/** 附點四分、附點八分音符 */
var [qd, ed] = [note({
	...quarter$1,
	dotted: true
}), note({
	...eighth$1,
	dotted: true
})];
/** 八分三連音中的一個音，三個一拍 */
var t = note({
	...eighth$1,
	triplet: true
});
/** 二分、四分休止符 */
var [hr, qr] = [rest(half), rest(quarter$1)];
// src/generation/genres/blues.ts
/** 藍調的 I、IV、V 都是屬七和弦。 */
var I$2 = {
	degree: 1,
	quality: "dominant7"
};
var IV$1 = {
	degree: 4,
	quality: "dominant7"
};
var V$2 = {
	degree: 5,
	quality: "dominant7"
};
var blues = {
	feel: "swing",
	barCounts: [12],
	progressions: [[
		I$2,
		I$2,
		I$2,
		I$2,
		IV$1,
		IV$1,
		I$2,
		I$2,
		V$2,
		IV$1,
		I$2,
		V$2
	]],
	chordColors: ["seventh"],
	scale: [
		0,
		3,
		5,
		7,
		10
	],
	passingTones: [6],
	chordToneBeats: [0],
	rhythms: {
		beginner: {
			phrase: [
				[
					e,
					e,
					q,
					e,
					e,
					q
				],
				[
					e,
					e,
					e,
					e,
					q,
					qr
				],
				[
					q,
					e,
					e,
					q,
					qr
				],
				[
					q,
					e,
					e,
					h
				],
				[
					q,
					q,
					e,
					e,
					q
				],
				[
					e,
					e,
					q,
					h
				],
				[
					qr,
					e,
					e,
					q,
					q
				]
			],
			ending: [
				[h, hr],
				[
					q,
					q,
					hr
				],
				[
					e,
					e,
					q,
					hr
				],
				[
					q,
					e,
					e,
					h
				]
			]
		},
		intermediate: {
			phrase: [
				[
					t,
					t,
					t,
					q,
					e,
					e,
					q
				],
				[
					t,
					t,
					t,
					q,
					q,
					qr
				],
				[
					e,
					e,
					q,
					t,
					t,
					t,
					q
				],
				[
					qr,
					e,
					e,
					t,
					t,
					t,
					q
				],
				[
					t,
					t,
					t,
					e,
					e,
					h
				],
				[
					qd,
					e,
					t,
					t,
					t,
					q
				],
				[
					e,
					q,
					e,
					q,
					qr
				],
				[
					e,
					q,
					e,
					t,
					t,
					t,
					q
				]
			],
			ending: [
				[h, hr],
				[
					q,
					q,
					hr
				],
				[
					t,
					t,
					t,
					q,
					hr
				],
				[
					e,
					q,
					e,
					hr
				],
				[
					t,
					t,
					t,
					q,
					h
				]
			]
		}
	},
	accompaniments: { strum: {
		strum: [
			quarter$1,
			quarter$1,
			quarter$1,
			quarter$1
		],
		drums: [
			{
				pieces: ["kick", "ride"],
				value: quarter$1
			},
			{
				pieces: ["snare", "ride"],
				value: eighth$1
			},
			{
				pieces: ["ride"],
				value: eighth$1
			},
			{
				pieces: ["kick", "ride"],
				value: quarter$1
			},
			{
				pieces: ["snare", "ride"],
				value: eighth$1
			},
			{
				pieces: ["ride"],
				value: eighth$1
			}
		]
	} }
};
// src/generation/genres/jazz.ts
var ii = {
	degree: 2,
	quality: "minor7"
};
var V$1 = {
	degree: 5,
	quality: "dominant7"
};
var I$1 = {
	degree: 1,
	quality: "major7"
};
var jazz = {
	feel: "swing",
	barCounts: [
		4,
		8,
		16,
		32
	],
	progressions: [[
		ii,
		V$1,
		I$1,
		I$1
	]],
	bridge: [
		ii,
		ii,
		V$1,
		V$1
	],
	chordColors: ["seventh"],
	scale: [
		0,
		2,
		4,
		5,
		7,
		9,
		11
	],
	passingTones: [],
	chordToneBeats: [0, 1920],
	rhythms: {
		beginner: {
			phrase: [
				[
					e,
					e,
					e,
					e,
					q,
					q
				],
				[
					q,
					e,
					e,
					e,
					e,
					q
				],
				[
					e,
					e,
					q,
					e,
					e,
					q
				],
				[
					q,
					e,
					e,
					q,
					e,
					e
				],
				[
					e,
					e,
					e,
					e,
					h
				],
				[
					e,
					e,
					e,
					e,
					q,
					qr
				],
				[
					qr,
					e,
					e,
					e,
					e,
					q
				],
				[
					h,
					e,
					e,
					q
				]
			],
			ending: [
				[h, hr],
				[
					q,
					q,
					hr
				],
				[
					e,
					e,
					q,
					h
				],
				[
					q,
					e,
					e,
					h
				]
			]
		},
		intermediate: {
			phrase: [
				[
					t,
					t,
					t,
					e,
					e,
					q,
					q
				],
				[
					t,
					t,
					t,
					e,
					e,
					e,
					e,
					q
				],
				[
					e,
					e,
					e,
					e,
					t,
					t,
					t,
					q
				],
				[
					q,
					e,
					e,
					t,
					t,
					t,
					q
				],
				[
					qr,
					e,
					e,
					t,
					t,
					t,
					q
				],
				[
					e,
					q,
					e,
					e,
					e,
					q
				],
				[
					e,
					q,
					e,
					t,
					t,
					t,
					q
				],
				[
					e,
					e,
					e,
					e,
					e,
					q,
					e
				],
				[
					qd,
					e,
					e,
					e,
					q
				]
			],
			ending: [
				[h, hr],
				[
					e,
					q,
					e,
					h
				],
				[
					t,
					t,
					t,
					q,
					h
				],
				[
					qd,
					e,
					h
				],
				[
					q,
					e,
					e,
					h
				]
			]
		}
	},
	accompaniments: { strum: {
		strum: [
			quarter$1,
			quarter$1,
			quarter$1,
			quarter$1
		],
		drums: [
			{
				pieces: ["ride"],
				value: quarter$1
			},
			{
				pieces: ["ride", "hihat"],
				value: eighth$1
			},
			{
				pieces: ["ride"],
				value: eighth$1
			},
			{
				pieces: ["ride"],
				value: quarter$1
			},
			{
				pieces: ["ride", "hihat"],
				value: eighth$1
			},
			{
				pieces: ["ride"],
				value: eighth$1
			}
		]
	} }
};
// src/generation/genres/pop.ts
var I = {
	degree: 1,
	quality: "major"
};
var IV = {
	degree: 4,
	quality: "major"
};
var V = {
	degree: 5,
	quality: "major"
};
// src/generation/genres/index.ts
/** 已完成的曲風。新增曲風時在這裡註冊。 */
var GENRES = {
	pop: {
		feel: "straight",
		barCounts: [
			4,
			8,
			16,
			32
		],
		progressions: [[
			I,
			V,
			{
				degree: 6,
				quality: "minor"
			},
			IV
		], [
			I,
			IV,
			V,
			I
		]],
		bridge: [
			IV,
			I,
			IV,
			V
		],
		chordColors: [
			"triad",
			"seventh",
			"added"
		],
		scale: [
			0,
			2,
			4,
			7,
			9
		],
		passingTones: [],
		chordToneBeats: [0],
		rhythms: {
			beginner: {
				phrase: [
					[
						q,
						q,
						q,
						q
					],
					[
						q,
						q,
						e,
						e,
						q
					],
					[
						e,
						e,
						q,
						q,
						q
					],
					[
						e,
						e,
						q,
						e,
						e,
						q
					],
					[
						q,
						e,
						e,
						q,
						q
					],
					[
						q,
						e,
						e,
						h
					],
					[
						h,
						q,
						q
					],
					[
						h,
						e,
						e,
						q
					],
					[
						q,
						q,
						q,
						qr
					],
					[
						e,
						e,
						e,
						e,
						q,
						qr
					]
				],
				ending: [
					[h, h],
					[w],
					[
						q,
						q,
						h
					],
					[
						e,
						e,
						q,
						h
					],
					[
						q,
						e,
						e,
						h
					]
				]
			},
			intermediate: {
				phrase: [
					[
						s,
						s,
						s,
						s,
						q,
						e,
						e,
						q
					],
					[
						q,
						s,
						s,
						s,
						s,
						q,
						q
					],
					[
						e,
						s,
						s,
						q,
						e,
						s,
						s,
						q
					],
					[
						s,
						s,
						e,
						q,
						s,
						s,
						e,
						q
					],
					[
						ed,
						s,
						q,
						e,
						q,
						e
					],
					[
						e,
						q,
						e,
						q,
						q
					],
					[
						e,
						q,
						e,
						s,
						s,
						s,
						s,
						q
					],
					[
						s,
						s,
						e,
						q,
						e,
						q,
						e
					],
					[
						qd,
						e,
						e,
						q,
						e
					]
				],
				ending: [
					[h, h],
					[
						e,
						q,
						e,
						h
					],
					[
						s,
						s,
						s,
						s,
						q,
						h
					],
					[
						qd,
						e,
						h
					],
					[
						q,
						e,
						e,
						h
					]
				]
			}
		},
		accompaniments: {
			arpeggio: {
				pluck: [
					"bass",
					3,
					2,
					1,
					"altBass",
					3,
					2,
					3
				],
				drums: [
					{
						pieces: ["kick"],
						value: quarter$1
					},
					{
						pieces: ["hihat"],
						value: quarter$1
					},
					{
						pieces: ["kick"],
						value: quarter$1
					},
					{
						pieces: ["hihat"],
						value: quarter$1
					}
				]
			},
			strum: {
				strum: [half, half],
				drums: [
					{
						pieces: ["kick"],
						value: quarter$1
					},
					{
						pieces: ["snare"],
						value: quarter$1
					},
					{
						pieces: ["kick"],
						value: quarter$1
					},
					{
						pieces: ["snare"],
						value: quarter$1
					}
				]
			}
		}
	},
	blues,
	jazz
};
// src/application/baseText.ts
/** 比這長的內容不會是基底，不花時間找。一首約 3000 字，放得下六十首。 */
var MAX_LENGTH = 2e5;
/** 說明文字裡讀不成 JSON 的括號，最多容忍幾個。 */
var MAX_FAILURES = 50;
var OPENERS = "{[";
var CLOSERS = "}]";
var QUOTES = "\"“”„＂";
/** 中文輸入法或聊天視窗換掉的標點。 */
var PUNCTUATION = {
	"｛": "{",
	"｝": "}",
	"［": "[",
	"］": "]",
	"：": ":",
	"，": ",",
	"\xA0": " "
};
/** 文字檔不一定是 UTF-8：Windows 的指令列會存成 UTF-16，舊的工具會存成 Big5。 */
function decodeText(bytes) {
	const [first, second] = bytes;
	const encoding = first === 255 && second === 254 ? "utf-16le" : first === 254 && second === 255 ? "utf-16be" : second === 0 ? "utf-16le" : first === 0 ? "utf-16be" : "utf-8";
	try {
		return new TextDecoder(encoding, { fatal: true }).decode(bytes);
	} catch {
		return new TextDecoder("big5").decode(bytes);
	}
}
/**
* 由任何文字中找出基底。AI 的回答常夾著說明、程式碼標記，或分成好幾段，
* 所以逐一找出成對的括號，不要求整份都是 JSON。
*/
function findItems(text) {
	const items = [];
	/** 沒有讀成基底的部分；裡面還有 "bars": [ 就是漏掉了一首 */
	let rest = "";
	let from = 0;
	let failures = text.length > MAX_LENGTH ? MAX_FAILURES : 0;
	for (let index = 0; index < text.length && failures < MAX_FAILURES; index++) {
		if (!OPENERS.includes(normal(text[index]))) continue;
		const block = blockAt(text, index);
		const found = block && parsed(block.json);
		if (!found) {
			failures++;
			continue;
		}
		if (found.length > 0) {
			items.push(...found);
			rest += text.slice(from, index);
			from = block.end + 1;
		}
		index = block.end;
	}
	rest += text.slice(from);
	return {
		items,
		isBroken: /["“”„＂]bars["“”„＂]\s*[:：]\s*[[［]/.test(rest)
	};
}
/** 不是 JSON 時是 null。 */
function parsed(json) {
	try {
		return itemsIn(JSON.parse(json));
	} catch {
		return null;
	}
}
var normal = (character) => PUNCTUATION[character] ?? character;
/** 由左括號讀到成對的右括號，順便把標點換成標準的 JSON。沒有成對時是 null。 */
function blockAt(text, start) {
	const output = [];
	let depth = 0;
	let quote = null;
	for (let index = start; index < text.length; index++) {
		const raw = text[index];
		if (quote) {
			if (raw === "\\") output.push(raw, text[++index] ?? "");
			else if (quote === "\"" ? raw === "\"" : QUOTES.includes(raw)) {
				output.push("\"");
				quote = null;
			} else output.push(raw < " " ? " " : raw);
			continue;
		}
		const character = normal(raw);
		if (QUOTES.includes(character)) {
			output.push("\"");
			quote = character;
		} else if (text.startsWith("//", index)) index = endOf(text, "\n", index) - 1;
		else if (text.startsWith("/*", index)) index = endOf(text, "*/", index) + 1;
		else if (/[\u200b-\u200d\u2060\ufeff]/.test(character)) continue;
		else {
			if (CLOSERS.includes(character)) dropTrailingComma(output);
			output.push(character);
			if (OPENERS.includes(character)) depth++;
			if (CLOSERS.includes(character) && --depth === 0) return {
				json: output.join(""),
				end: index
			};
		}
	}
	return null;
}
var endOf = (text, mark, from) => {
	const found = text.indexOf(mark, from);
	return found === -1 ? text.length : found;
};
function dropTrailingComma(output) {
	let last = output.length - 1;
	while (last >= 0 && output[last].trim() === "") last--;
	if (output[last] === ",") output.splice(last, 1);
}
/** 最外層可以是一首、一個陣列，或再包一層，例如 `{ "bases": [...] }`。 */
function itemsIn(data, depth = 0) {
	if (typeof data !== "object" || data === null || depth > 3) return [];
	if (Array.isArray(data)) return data.flatMap((each) => itemsIn(each, depth + 1));
	const fields = data;
	if ("bars" in fields || "format" in fields) return [fields];
	return Object.values(fields).flatMap((each) => itemsIn(each, depth + 1));
}
// src/application/baseFile.ts
/** 檔案開頭用來辨認格式的欄位。 */
var BASE_FORMAT = {
	format: "guitar-exercise-base",
	version: 1
};
var KEYS = [
	"C",
	"G",
	"D",
	"A",
	"E"
];
var TEMPO = {
	min: 60,
	max: 140
};
var MAX_NAME = 30;
/** 一次最多列出幾個問題，太多時貼回給 AI 反而看不清楚。 */
var MAX_PROBLEMS = 20;
/**
* 讀取由 AI 技能產生的基底，內容可以有一首或多首，也可以夾著說明文字。
* 看得出原意的寫法直接接受；其餘的說明會原封不動貼回給 AI 修改，所以一次列出所有問題，並指出是哪一小節的哪個音。
*/
function readBases(text) {
	const { items, isBroken } = findItems(text);
	if (isBroken) return {
		ok: false,
		problems: ["內容不完整，或不是正確的 JSON。請重新複製整份基底，由最前面的 { 到最後的 }；仍不行時，請 AI 重新輸出"]
	};
	if (items.length === 0) return {
		ok: false,
		problems: [`找不到基底。內容要是 JSON，有 "format": "${BASE_FORMAT.format}" 與 "bars"`]
	};
	const read = items.map((item, index) => readBase(item, items.length > 1 ? `第 ${index + 1} 首：` : ""));
	const problems = read.flatMap((each) => each.problems);
	if (problems.length === 0) return {
		ok: true,
		bases: read.map(({ base }) => base)
	};
	const more = problems.length - MAX_PROBLEMS;
	return {
		ok: false,
		problems: more > 0 ? [...problems.slice(0, MAX_PROBLEMS), `還有 ${more} 個問題，先修正以上的`] : problems
	};
}
var isObject = (data) => typeof data === "object" && data !== null && !Array.isArray(data);
function readBase(data, where) {
	if ((data["format"] ?? BASE_FORMAT.format) !== BASE_FORMAT.format) return { problems: [`${where}不是基底，format 要寫 "${BASE_FORMAT.format}"`] };
	if (Number(data["version"] ?? BASE_FORMAT.version) !== BASE_FORMAT.version) return { problems: [`${where}只認得 version ${BASE_FORMAT.version}。如果技能比網站新，請先更新網站`] };
	const problems = [];
	const check = (isValid, problem) => {
		if (!isValid) problems.push(where + problem);
	};
	const { bars } = data;
	const name = typeof data["name"] === "string" ? data["name"].replace(/\s+/g, " ").trim() : "";
	check(name !== "" && name.length <= MAX_NAME, `name 要有 1–${MAX_NAME} 個字`);
	const genre = toGenre(data["genre"]);
	check(genre !== void 0, `genre 只能是 ${Object.keys(GENRES).join("、")}`);
	const { key, problem: keyProblem } = toKey(data["key"]);
	if (keyProblem) check(false, keyProblem);
	const tempo = toTempo(data["tempo"]);
	check(tempo >= TEMPO.min && tempo <= TEMPO.max, `tempo 要是 ${TEMPO.min}–${TEMPO.max} 的整數`);
	const backings = Object.keys(genre ? GENRES[genre].accompaniments : {
		arpeggio: 0,
		strum: 0
	});
	const accompaniment = toAccompaniment(data["accompaniment"], backings);
	check(accompaniment !== void 0, `accompaniment 在這個曲風只能是 ${backings.join("、")}`);
	const isLengthValid = Array.isArray(bars) && bars.length >= 1 && bars.length <= 32;
	check(isLengthValid, `bars 要有 1–32 小節`);
	const chords = [];
	const notes = [];
	(isLengthValid ? bars : []).forEach((bar, index) => {
		const label = `${where}第 ${index + 1} 小節：`;
		const { chord, melody } = isObject(bar) ? bar : {};
		const readChord = key ? toDegree(chord, key) : null;
		if (typeof readChord === "string") problems.push(label + readChord);
		else if (readChord) chords.push(readChord);
		const line = readMelody(melody);
		if (!Array.isArray(line)) problems.push(label + line.problem);
		else if (spanOf(line) > MAX_BAR_SPAN) problems.push(`${label}最高與最低音差了 ${spanOf(line)} 個半音，一個把位彈不到，請縮到 ${MAX_BAR_SPAN} 以內`);
		else notes.push(...line);
	});
	if (problems.length > 0) return { problems };
	if (!isComplete(notes)) return { problems: [`${where}整首都是休止`] };
	return {
		problems,
		base: {
			name,
			notes,
			backing: {
				genre,
				key,
				tempo,
				accompaniment,
				chords
			}
		}
	};
}
/** 不分大小寫，也接受畫面上的中文名稱。 */
var GENRE_NAMES = {
	流行: "pop",
	藍調: "blues",
	爵士: "jazz"
};
var ACCOMPANIMENT_NAMES = {
	分解和弦: "arpeggio",
	刷奏: "strum"
};
var wordOf = (data) => typeof data === "string" ? data.normalize("NFKC").trim() : "";
function toGenre(data) {
	const word = wordOf(data).toLowerCase();
	return (Object.hasOwn(GENRE_NAMES, word) ? GENRE_NAMES[word] : void 0) ?? Object.keys(GENRES).find((genre) => genre === word);
}
/** 沒寫時用曲風預設的；曲風只有一種伴奏時，寫什麼都只能是它。 */
function toAccompaniment(data, backings) {
	if (data === void 0 || data === null || backings.length === 1) return backings[0];
	const word = wordOf(data).toLowerCase();
	return backings.find((each) => each === (Object.hasOwn(ACCOMPANIMENT_NAMES, word) ? ACCOMPANIMENT_NAMES[word] : word));
}
/** 小調的旋律以哪個音為「1」不明確，不能猜，只提示該改成哪個大調。 */
function toKey(data) {
	const word = wordOf(data).replaceAll("♯", "#").replaceAll("♭", "b");
	const [, letter, sign, mode] = /^([A-Ga-g])([#b]?)\s*(.*)$/.exec(word) ?? [];
	const tonic = letter && letter.toUpperCase() + sign;
	if (tonic && /^(m|min|minor|小調)$/.test(mode)) {
		const relative = KEYS.find((each) => pitchClassOf(each) === (pitchClassOf(tonic) + 3) % 12);
		return { problem: `key 只能是大調，不支援 ${tonic} 小調。${relative ? `請改成 ${relative}，和弦不變，簡譜的 1 改以 ${relative} 為準` : `可用的有 ${KEYS.join("、")}`}` };
	}
	if (tonic && KEYS.includes(tonic) && /^(major|maj|大調|調)?$/i.test(mode)) return { key: tonic };
	return { problem: `key 只能是 ${KEYS.join("、")}（都是大調）` };
}
/** 讀不出來時是 NaN。 */
var toTempo = (data) => typeof data === "number" ? Math.round(data) : Math.round(Number(/^(\d+(?:\.\d+)?)\s*(?:bpm)?$/i.exec(wordOf(data))?.[1]));
/**
* 開放把位是 29 個連續的半音。一小節在這個範圍內時，不論移到哪個調，
* 都有一個八度彈得到（29 - 12 = 17）。
*/
var MAX_BAR_SPAN = 17;
function spanOf(notes) {
	const pitches = notes.flatMap(({ pitch }) => pitch ? [semitonesOf(pitch)] : []);
	return pitches.length === 0 ? 0 : Math.max(...pitches) - Math.min(...pitches);
}
/** 和弦名稱換成第幾級，才能換到別的調。無法辨認時回傳說明。 */
function toDegree(symbol, key) {
	const scale = majorScale(key);
	const written = typeof symbol === "string" ? symbol.trim() : "";
	try {
		const { root, quality } = parseChord(standardChord(written));
		const degree = scale.findIndex((name) => pitchClassOf(name) === pitchClassOf(root)) + 1;
		if (degree === 0) return `和弦 ${written} 的根音不在 ${key} 大調內，只能用 ${scale.join("、")}`;
		return {
			degree,
			quality
		};
	} catch {
		return `不認得和弦「${written}」。每小節一個，種類只有大三（G）、小三（Gm）、G7、Gm7、Gmaj7、Gadd9`;
	}
}
/** 同一種和弦常見的其他寫法。 */
var SUFFIXES = [
	[/^(?:maj|M|major)$/, ""],
	[/^(?:min|mi|-|minor)$/, "m"],
	[/^(?:M|Maj|ma|[△Δ∆])7$|^[△Δ∆]$/, "maj7"],
	[/^(?:min|mi|-)7$/, "m7"],
	[/^dom7$/, "7"],
	[/^\(?(?:add9|Add9|add2)\)?$/, "add9"]
];
function standardChord(symbol) {
	const [, letter = "", sign = "", suffix = ""] = /^([A-Ga-g])([#b]?)(.*)$/.exec(symbol.normalize("NFKC").replaceAll("♯", "#").replaceAll("♭", "b")) ?? [];
	return letter.toUpperCase() + sign + (SUFFIXES.find(([pattern]) => pattern.test(suffix))?.[1] ?? suffix);
}
var TOKEN = /^(?:([0rR])|([#b]?)([1-7])([#b]?)([',]?)):(1|2|4|8|16)([.tT]?)$/;
/** 分成一個一個音。逗號是低八度，但在時值後面的一定是分隔；小節線沒有意義。 */
var tokensOf = (text) => text.normalize("NFKC").replace(/[‘’′ʹʼ`´]/g, "'").replaceAll("♯", "#").replaceAll("♭", "b").replace(/[\u200b-\u200d\u2060\ufeff]/g, "").replace(/[|｜]/g, " ").replace(/\s*:\s*/g, ":").replace(/(:\d+)[·•]/g, "$1.").replace(/(:\d+[.tT]?)[,;、]/g, "$1 ").trim().split(/\s+/);
/** 一小節的旋律，例如 `3:4 5:8 6:8 1':2`。 */
function readMelody(data) {
	const text = Array.isArray(data) ? data.join(" ") : data;
	if (typeof text !== "string" || text.trim() === "") return { problem: "melody 要寫一小節的旋律，例如 \"3:4 5:8 6:8 5:2\"" };
	const notes = [];
	for (const [index, token] of tokensOf(text).entries()) {
		const note = toNote(token);
		if (!note) return { problem: `第 ${index + 1} 個音「${token}」寫法不對，要像 5:8、b7:4.、1':2、6,:4、0:4` };
		if (lengthOf$1(notes) === 3840) return { problem: `第 ${index + 1} 個音「${token}」已超出 4 拍` };
		const obstacle = obstacleTo(notes, note.value);
		if (obstacle === "barFull") return { problem: `加上第 ${index + 1} 個音「${token}」後超過 4 拍` };
		if (obstacle) return { problem: `第 ${index + 1} 個音「${token}」的位置不對：三連音要由正拍開始，三個一組` };
		notes.push(note);
	}
	const beats = lengthOf$1(notes) / 960;
	return beats === 4 ? notes : { problem: `只有 ${Math.round(beats * 100) / 100} 拍，要剛好 4 拍` };
}
function toNote(token) {
	const [, rest, before, degree, after, octave, base, extra] = TOKEN.exec(token) ?? [];
	if (base === void 0 || before && after) return null;
	const sign = before || after;
	const value = {
		base: Number(base),
		dotted: extra === ".",
		triplet: extra?.toLowerCase() === "t"
	};
	if (value.dotted && [1, 16].includes(value.base) || value.triplet && value.base !== 8) return null;
	if (rest) return {
		value,
		pitch: null
	};
	return {
		value,
		pitch: {
			degree: Number(degree),
			alter: sign === "#" ? 1 : sign === "b" ? -1 : 0,
			octave: octave === "'" ? 1 : octave === "," ? -1 : 0
		}
	};
}
// src/domain/exercise.ts
/** 各把位使用的格數（設計規劃 5.2）。 */
var POSITION_FRETS = {
	open: {
		min: 0,
		max: 4
	},
	fret5: {
		min: 5,
		max: 8
	},
	fret7: {
		min: 7,
		max: 10
	}
};
// src/domain/fretboard.ts
var STRING_NUMBERS = [
	1,
	2,
	3,
	4,
	5,
	6
];
var OPEN_PITCHES = {
	1: 64,
	2: 59,
	3: 55,
	4: 50,
	5: 45,
	6: 40
};
function pitchAt({ string, fret }) {
	return OPEN_PITCHES[string] + fret;
}
/** 在指定的格數範圍內，能彈出這個音的所有位置，由細弦到粗弦。 */
var positionsFor = (pitch, { min, max }) => STRING_NUMBERS.map((string) => ({
	string,
	fret: pitch - OPEN_PITCHES[string]
})).filter(({ fret }) => fret >= min && fret <= max);
/** 按法實際發出的音，由細弦到粗弦。 */
var pitchesOf = (voicing) => STRING_NUMBERS.flatMap((string) => {
	const fret = voicing[string];
	return fret === null ? [] : [pitchAt({
		string,
		fret
	})];
});
// src/domain/exerciseRules.ts
/** 左手不換把位時，按弦的格數差上限（空弦不計）。 */
var MAX_FRET_SPAN = 3;
/** 任何曲子都要符合的不變條件（設計規劃 4.3）。回傳所有問題的說明；沒有問題時為空陣列。 */
function findViolations({ bars, request }) {
	const frets = POSITION_FRETS[request.position];
	return bars.flatMap((bar, index) => barViolations(bar, frets).map((problem) => `第 ${index + 1} 小節：${problem}`));
}
var barViolations = ({ melody, chords }, frets) => [
	...fillsBar(melody) ? [] : ["旋律沒有剛好填滿小節"],
	...fillsBar(chords) ? [] : ["和弦沒有剛好填滿小節"],
	...melodyViolations(melody, frets),
	...chords.every(({ strings, voicing }) => !strings || strings.length > 0 && strings.every((string) => voicing[string] !== null)) ? [] : ["分解和弦撥到沒有按的弦"],
	...chords.filter((chord) => !matchesSymbol(chord)).map(({ symbol }) => `按法與和弦名稱 ${symbol} 不符`)
];
function fillsBar(events) {
	let end = 0;
	for (const { start, value } of events) {
		if (start !== end) return false;
		end += durationOf(value);
	}
	return end === BAR_TICKS;
}
function melodyViolations(melody, { min, max }) {
	const notes = melody.filter((event) => event.kind === "note");
	const slursConnect = melody.every((event, index) => isConnected(event, melody[index + 1]));
	const pressed = notes.map(({ position }) => position.fret).filter((fret) => fret > 0);
	return [
		...notes.every(({ position, pitch }) => pitchAt(position) === pitch) ? [] : ["旋律的弦格與音高不符"],
		...notes.every(({ position }) => position.fret >= min && position.fret <= max) ? [] : ["旋律超出把位"],
		...pressed.length === 0 || Math.max(...pressed) - Math.min(...pressed) <= MAX_FRET_SPAN ? [] : ["旋律的按弦格數差太大"],
		...slursConnect ? [] : ["圓滑音沒有連到同一條弦上正確的方向"]
	];
}
/** 沒有圓滑音，或圓滑音確實能連到下一個音。空弦沒有手指可滑。 */
function isConnected(event, next) {
	if (event.kind === "rest" || !event.slur) return true;
	if (next?.kind !== "note" || next.position.string !== event.position.string) return false;
	const step = next.position.fret - event.position.fret;
	if (event.slur === "pullOff") return step < 0;
	return step > 0 && (event.slur === "hammerOn" || event.position.fret > 0);
}
function matchesSymbol({ symbol, voicing }) {
	const tones = chordTones(parseChord(symbol));
	const pitches = pitchesOf(voicing);
	const sounding = pitches.map((pitch) => pitch % 12);
	return tones.every((tone) => sounding.includes(tone)) && sounding.every((tone) => tones.includes(tone)) && Math.min(...pitches) % 12 === tones[0];
}
// src/generation/backing.ts
/** 每小節一個和弦，配上曲風的伴奏與鼓。 */
function accompany(shapes, { accompaniments }, accompaniment) {
	const pattern = accompaniments[accompaniment];
	if (!pattern) throw new RangeError(`這個曲風沒有這種伴奏：${accompaniment}`);
	const { strum = [], pluck, drums } = pattern;
	return shapes.map((shape, bar) => ({
		chords: pluck ? arpeggiate(shape, pluck, bar === shapes.length - 1) : strummed(shape, strum),
		drums: inSequence(drums)
	}));
}
var strummed = ({ chord, voicing }, values) => inSequence(values.map((value) => ({
	value,
	symbol: chordSymbol(chord),
	voicing
})));
/** 最後一小節的後半改成整組撥響，聽起來才像結束。 */
function arpeggiate({ chord, voicing }, pluck, isLast) {
	const symbol = chordSymbol(chord);
	const plucked = pluck.map((each) => ({
		value: eighth$1,
		symbol,
		voicing,
		strings: [stringFor(each, voicing)]
	}));
	return inSequence(isLast ? [...plucked.slice(0, pluck.length / 2), {
		value: half,
		symbol,
		voicing
	}] : plucked);
}
function stringFor(pluck, voicing) {
	const [bass, altBass] = STRING_NUMBERS.filter((string) => voicing[string] !== null).reverse();
	if (pluck === "bass") return bass;
	return pluck === "altBass" ? altBass : pluck;
}
// src/generation/barreChords.ts
var form = (quality, rootString, ...offsets) => ({
	quality,
	rootString,
	offsets
});
var BARRE_FORMS = [
	form("major", 6, 0, 2, 2, 1, 0, 0),
	form("minor", 6, 0, 2, 2, 0, 0, 0),
	form("dominant7", 6, 0, 2, 0, 1, 0, 0),
	form("minor7", 6, 0, 2, 0, 0, 0, 0),
	form("major7", 6, 0, 2, 1, 1, 0, 0),
	form("major", 5, null, 0, 2, 2, 2, 0),
	form("minor", 5, null, 0, 2, 2, 1, 0),
	form("dominant7", 5, null, 0, 2, 0, 2, 0),
	form("minor7", 5, null, 0, 2, 0, 1, 0),
	form("major7", 5, null, 0, 2, 1, 2, 0)
];
/** 食指封住指定的格時，得到的和弦。 */
function moveTo({ quality, rootString, offsets }, fret) {
	const lowToHigh = [...STRING_NUMBERS].reverse();
	return {
		quality,
		voicing: Object.fromEntries(lowToHigh.map((string, index) => {
			const offset = offsets[index];
			return [string, offset === null ? null : fret + offset];
		})),
		root: pitchAt({
			string: rootString,
			fret
		}) % 12
	};
}
var FRETS = Array.from({ length: 12 }, (_, index) => index + 1);
var ROOTS = [
	"C",
	"D",
	"E",
	"F",
	"G",
	"A",
	"B"
].flatMap((letter) => [
	"b",
	"",
	"#"
].map((sign) => letter + sign));
var QUALITIES = [...new Set(BARRE_FORMS.map(({ quality }) => quality))];
/** 由琴頭往下找，用最先遇到的手型。 */
var nearestTheNut = FRETS.flatMap((fret) => BARRE_FORMS.map((barre) => moveTo(barre, fret)));
/** 每個根音與和弦種類各一個封閉按法，食指在第 1 到 7 格。 */
var BARRE_CHORDS = ROOTS.flatMap((root) => QUALITIES.map((quality) => ({
	chord: {
		root,
		quality
	},
	voicing: nearestTheNut.find((moved) => moved.quality === quality && moved.root === pitchClassOf(root)).voicing
})));
// src/generation/openChords.ts
/** 初階的開放按法庫（設計規劃 5.4）。 */
var OPEN_CHORDS = [
	{
		chord: {
			root: "G",
			quality: "major"
		},
		voicing: {
			6: 3,
			5: 2,
			4: 0,
			3: 0,
			2: 0,
			1: 3
		}
	},
	{
		chord: {
			root: "C",
			quality: "major"
		},
		voicing: {
			6: null,
			5: 3,
			4: 2,
			3: 0,
			2: 1,
			1: 0
		}
	},
	{
		chord: {
			root: "D",
			quality: "major"
		},
		voicing: {
			6: null,
			5: null,
			4: 0,
			3: 2,
			2: 3,
			1: 2
		}
	},
	{
		chord: {
			root: "A",
			quality: "major"
		},
		voicing: {
			6: null,
			5: 0,
			4: 2,
			3: 2,
			2: 2,
			1: 0
		}
	},
	{
		chord: {
			root: "E",
			quality: "major"
		},
		voicing: {
			6: 0,
			5: 2,
			4: 2,
			3: 1,
			2: 0,
			1: 0
		}
	},
	{
		chord: {
			root: "E",
			quality: "minor"
		},
		voicing: {
			6: 0,
			5: 2,
			4: 2,
			3: 0,
			2: 0,
			1: 0
		}
	},
	{
		chord: {
			root: "E",
			quality: "dominant7"
		},
		voicing: {
			6: 0,
			5: 2,
			4: 0,
			3: 1,
			2: 0,
			1: 0
		}
	},
	{
		chord: {
			root: "A",
			quality: "dominant7"
		},
		voicing: {
			6: null,
			5: 0,
			4: 2,
			3: 0,
			2: 2,
			1: 0
		}
	},
	{
		chord: {
			root: "B",
			quality: "dominant7"
		},
		voicing: {
			6: null,
			5: 2,
			4: 1,
			3: 2,
			2: 0,
			1: 2
		}
	},
	{
		chord: {
			root: "D",
			quality: "dominant7"
		},
		voicing: {
			6: null,
			5: null,
			4: 0,
			3: 2,
			2: 1,
			1: 2
		}
	},
	{
		chord: {
			root: "G",
			quality: "dominant7"
		},
		voicing: {
			6: 3,
			5: 2,
			4: 0,
			3: 0,
			2: 0,
			1: 1
		}
	},
	{
		chord: {
			root: "D",
			quality: "minor7"
		},
		voicing: {
			6: null,
			5: null,
			4: 0,
			3: 2,
			2: 1,
			1: 1
		}
	},
	{
		chord: {
			root: "A",
			quality: "minor7"
		},
		voicing: {
			6: null,
			5: 0,
			4: 2,
			3: 0,
			2: 1,
			1: 0
		}
	},
	{
		chord: {
			root: "E",
			quality: "minor7"
		},
		voicing: {
			6: 0,
			5: 2,
			4: 2,
			3: 0,
			2: 3,
			1: 0
		}
	},
	{
		chord: {
			root: "C",
			quality: "major7"
		},
		voicing: {
			6: null,
			5: 3,
			4: 2,
			3: 0,
			2: 0,
			1: 0
		}
	},
	{
		chord: {
			root: "G",
			quality: "major7"
		},
		voicing: {
			6: 3,
			5: 2,
			4: 0,
			3: 0,
			2: 0,
			1: 2
		}
	},
	{
		chord: {
			root: "D",
			quality: "major7"
		},
		voicing: {
			6: null,
			5: null,
			4: 0,
			3: 2,
			2: 2,
			1: 2
		}
	},
	{
		chord: {
			root: "F",
			quality: "major7"
		},
		voicing: {
			6: null,
			5: null,
			4: 3,
			3: 2,
			2: 1,
			1: 0
		}
	},
	{
		chord: {
			root: "A",
			quality: "major7"
		},
		voicing: {
			6: null,
			5: 0,
			4: 2,
			3: 1,
			2: 2,
			1: 0
		}
	},
	{
		chord: {
			root: "G",
			quality: "add9"
		},
		voicing: {
			6: 3,
			5: null,
			4: 0,
			3: 2,
			2: 0,
			1: 3
		}
	},
	{
		chord: {
			root: "C",
			quality: "add9"
		},
		voicing: {
			6: null,
			5: 3,
			4: 2,
			3: 0,
			2: 3,
			1: 0
		}
	},
	{
		chord: {
			root: "F",
			quality: "add9"
		},
		voicing: {
			6: null,
			5: null,
			4: 3,
			3: 2,
			2: 1,
			1: 3
		}
	},
	{
		chord: {
			root: "A",
			quality: "add9"
		},
		voicing: {
			6: null,
			5: 0,
			4: 2,
			3: 4,
			2: 2,
			1: 0
		}
	},
	{
		chord: {
			root: "B",
			quality: "minor7"
		},
		voicing: {
			6: null,
			5: 2,
			4: 0,
			3: 2,
			2: 0,
			1: 2
		}
	},
	{
		chord: {
			root: "F#",
			quality: "minor7"
		},
		voicing: {
			6: 2,
			5: null,
			4: 2,
			3: 2,
			2: 2,
			1: 0
		}
	}
];
// src/generation/chordGoals.ts
var SHAPES = {
	open: OPEN_CHORDS,
	barre: BARRE_CHORDS
};
/** 依練習目標決定可用的和弦進行與按法。 */
function harmonyFor({ progressions, bridge }, { chordVoicing, chordColor }) {
	return {
		progressions: progressions.map((chords) => chords.map(COLORS[chordColor])),
		bridge: bridge?.map(COLORS[chordColor]),
		shapes: SHAPES[chordVoicing]
	};
}
/**
* 加九和弦：第一、四級加九度，小三和弦加七度；第五級維持三和弦，回到第一級才有力。
* 已經是七和弦的不變。
*/
function withAdded({ degree, quality }) {
	if (quality === "minor") return {
		degree,
		quality: "minor7"
	};
	return {
		degree,
		quality: quality === "major" && degree !== 5 ? "add9" : quality
	};
}
/** 三和弦加上調內的七音：第五級是屬七和弦，其餘的大三和弦是大七和弦。已經是七和弦的不變。 */
function withSeventh({ degree, quality }) {
	if (quality === "minor") return {
		degree,
		quality: "minor7"
	};
	if (quality === "major") return {
		degree,
		quality: degree === 5 ? "dominant7" : "major7"
	};
	return {
		degree,
		quality
	};
}
var COLORS = {
	triad: (chord) => chord,
	seventh: withSeventh,
	added: withAdded
};
// src/generation/fingeringSolver.ts
/**
* 把音高換成弦與格。把位內彈不到其中任何一個音時回傳 null。
*
* 在 4 到 5 格的把位內，只有開放把位的 B3 有兩個位置，其餘的音都只有一個，
* 所以選格數最小的即可：B3 用空弦，不必伸小指按第 4 格（設計規劃 5.5）。
*/
function solveFingering(pitches, frets) {
	const positions = pitches.map((pitch) => positionOf(pitch, frets));
	return positions.every((position) => position !== void 0) ? positions : null;
}
/** 一個音在把位內用哪個位置彈；彈不到時是 undefined。 */
var positionOf = (pitch, frets) => positionsFor(pitch, frets).sort((a, b) => a.fret - b.fret)[0];
// src/domain/random.ts
/** 相同 seed 得到相同的序列（mulberry32 演算法）。 */
function seededRandom(seed) {
	let state = seed | 0;
	return () => {
		state = state + 0x6d2b79f5 | 0;
		let mixed = Math.imul(state ^ state >>> 15, state | 1);
		mixed ^= mixed + Math.imul(mixed ^ mixed >>> 7, mixed | 61);
		return ((mixed ^ mixed >>> 14) >>> 0) / 2 ** 32;
	};
}
function pick(items, random) {
	if (items.length === 0) throw new RangeError("沒有項目可選");
	return items[Math.floor(random() * items.length)];
}
// src/generation/harmonyGenerator.ts
/** 這個調中，每個和弦都有按法可用的進行。沒有任何一種時，這個調就不能選（設計規劃 5.4）。 */
function playableProgressions({ key, progressions, shapes }) {
	const scale = majorScale(key);
	return progressions.filter((progression) => progression.every((degreeChord) => findShape(toChord(degreeChord, scale), shapes) !== void 0));
}
/** 這個調的進行中用得到的和弦，不重複，由第一級開始。 */
function playableChords(options) {
	const scale = majorScale(options.key);
	const degrees = playableProgressions(options).flat().sort((a, b) => a.degree - b.degree);
	return [...new Set(degrees.map((degreeChord) => findShape(toChord(degreeChord, scale), options.shapes)))];
}
/** 每小節一個和弦；小節數比進行長時，重複同一個進行，B 段則用自己的進行。 */
function generateHarmony(options, random) {
	const playable = playableProgressions(options);
	if (playable.length === 0) throw new RangeError(`${options.key} 調沒有可用的和弦進行`);
	const progression = pick(playable, random);
	const scale = majorScale(options.key);
	const shapesOf = (chords) => chords.map((degreeChord) => findShape(toChord(degreeChord, scale), options.shapes));
	const verse = shapesOf(progression);
	const bridge = shapesOf(options.bridge ?? progression);
	return options.form.map(({ isBridge }, bar) => {
		const shapes = isBridge ? bridge : verse;
		return shapes[bar % shapes.length];
	});
}
var toChord = ({ degree, quality }, scale) => ({
	root: scale[degree - 1],
	quality
});
/** 加九和弦沒有順手的按法時，改用大三和弦。 */
var findShape = (chord, shapes) => shapes.find((shape) => chordSymbol(shape.chord) === chordSymbol(chord)) ?? (chord.quality === "add9" ? findShape({
	...chord,
	quality: "major"
}, shapes) : void 0);
// src/generation/melodyEvents.ts
/** 依時值與音高排成旋律，休止是 null；弦格依序取用。 */
var toMelody = (pattern, pitches, positions) => inSequence(pattern).map(({ start, value }, index) => {
	const pitch = pitches[index];
	return pitch === null ? {
		kind: "rest",
		start,
		value
	} : {
		kind: "note",
		start,
		value,
		pitch,
		position: positions.next().value
	};
});
/** 完全相同的重複，奏法也相同。 */
function articulated(articulate, random) {
	const played = /* @__PURE__ */ new Map();
	return (notes) => {
		const id = JSON.stringify(notes);
		const result = played.get(id) ?? articulate(notes, random);
		played.set(id, result);
		return result;
	};
}
// src/generation/levels.ts
/** 由低到高排列。 */
var LEVELS = {
	beginner: {
		tempo: {
			min: 60,
			max: 90
		},
		maxLeap: 7,
		chordVoicings: ["open"],
		positions: ["open"],
		melodyGoals: ["none", "alternatePicking"]
	},
	intermediate: {
		tempo: {
			min: 60,
			max: 140
		},
		maxLeap: 12,
		chordVoicings: ["open", "barre"],
		positions: [
			"open",
			"fret5",
			"fret7"
		],
		melodyGoals: [
			"none",
			"alternatePicking",
			"legato"
		]
	}
};
// src/generation/melodyGenerator.ts
/** 選音的偏好。數字越大越常出現，依試聽結果調整。 */
var TASTE = {
	/** 旋律只用第 1 到 4 弦，低音留給和弦 */
	lowestString: 4,
	/** 與前一音差幾個半音的權重；沒列出的用 wideLeap */
	intervals: [
		2,
		5,
		7,
		3,
		2,
		.7,
		.1,
		.3
	],
	wideLeap: .1,
	/** 級進後繼續同方向，與馬上折回原來的音的加權；線條才不會一直來回 */
	flow: 1.6,
	zigzag: .5,
	/** 第 3 拍與其他位置的和弦音加權 */
	strongBeatChordTone: 4,
	chordTone: 1.5,
	/** 大跳（5 半音以上）之後，反向級進與同向前進的加權 */
	leap: 5,
	turnBack: 3,
	keepGoing: .3,
	/** 比八分音符短的音之後最多跳幾個半音，太遠手跟不上 */
	fastLeap: 5,
	/** 離音域中央多遠時開始變少，單位為半音 */
	spread: 5,
	/** 最高點之前保留幾個半音，以及最高點那一小節的中心升高多少 */
	headroom: 2,
	peakRise: 4,
	/** 移高重複時升高幾個半音 */
	raise: 3,
	/** 和弦不同時，重複的樂句可以偏離幾個半音來配合和弦 */
	echoLooseness: 1.2,
	/** 模仿段落的旋律時，可以偏離幾個半音，以及方向不同時的加權 */
	contourLooseness: 1.8,
	offContour: .1
};
/** 一小節最多重選幾次；選不出來就整首重來 */
var BAR_ATTEMPTS = 20;
/** 每小節的音高，休止為 null。走到沒有音可選時回傳 null，由呼叫端重選。 */
function generateMelody(options, random) {
	const { chords, rhythm, form } = options;
	const range = melodyRange(options.frets);
	const peakBar = form.findIndex(({ isPeak }) => isPeak);
	const contour = options.contour && nearRange(options.contour, range);
	const bars = [];
	for (const [bar, pattern] of rhythm.entries()) {
		const plan = form[bar];
		const played = notesIn(bars.flat());
		const highest = Math.max(0, ...played);
		const source = plan.echoes === void 0 ? null : notesIn(bars[plan.echoes]);
		const ceiling = bar < peakBar ? range.at(-1) - TASTE.headroom : bar > peakBar && peakBar >= 0 ? highest - 1 : 1e400;
		const next = form[bar + 1];
		const place = {
			chord: chords[bar],
			plan,
			isLast: bar === rhythm.length - 1,
			leadsTo: next?.echoes === void 0 || next.isRaised ? void 0 : notesIn(bars[next.echoes] ?? [])[0],
			range: range.filter((pitch) => pitch <= ceiling),
			center: (range[0] + range.at(-1)) / 2 + (plan.isPeak ? TASTE.peakRise : 0),
			echo: source && {
				source,
				isRaised: plan.isRaised ?? false,
				isExact: !plan.isRaised && chords[bar] === chords[plan.echoes]
			},
			model: source ? null : contour?.[bar] ?? null
		};
		let pitches = null;
		for (let attempt = 0; attempt < BAR_ATTEMPTS && !pitches; attempt++) {
			const candidate = melodyBar(pattern, place, played, reachAfter(rhythm[bar - 1], options.maxLeap), options, random);
			if (candidate && (!plan.isPeak || Math.max(...notesIn(candidate)) > highest)) pitches = candidate;
		}
		if (!pitches) return null;
		bars.push(pitches);
	}
	return bars;
}
function melodyBar(pattern, { chord: chordName, plan, isLast, leadsTo, range, center, echo, model }, before, firstReach, { key, scale: scaleSteps, passingTones, chordToneBeats, frets, maxLeap, moveWeight = () => 1 }, random) {
	const tonic = pitchClassOf(key);
	const inKey = (steps) => steps.map((step) => (tonic + step) % 12);
	const [scale, passing, chord] = [
		inKey(scaleSteps),
		inKey(passingTones),
		chordTones(chordName)
	];
	const lastNote = pattern.findLastIndex(({ rest }) => !rest);
	const played = [...before];
	let reach = firstReach;
	let resolving = false;
	const pitches = [];
	for (const [index, { start, rest, value }] of inSequence(pattern).entries()) {
		if (rest) {
			pitches.push(null);
			continue;
		}
		const canPass = !resolving && isShortAndOffBeat(start, value) && pattern[index + 1]?.rest === false;
		const targets = index === lastNote && (isLast || plan.ending) ? endingTones(chord, tonic, isLast ? "final" : plan.ending) : chordToneBeats.includes(start) ? chord : [
			...scale,
			...chord,
			...canPass ? passing : []
		];
		const earlier = pattern[index - 1];
		const previous = played.at(-1);
		const connection = (pitch) => earlier && !earlier.rest && previous !== void 0 ? moveWeight({
			from: positionOf(previous, frets),
			fromValue: earlier.value,
			to: positionOf(pitch, frets),
			start
		}) : 1;
		const position = played.length - before.length;
		const likeness = (pitch) => echo ? resemblance(pitch, position, previous, echo) : model ? imitation(pitch, position, previous, model) : 1;
		const isWithinReach = (pitch) => index !== lastNote || leadsTo === void 0 || Math.abs(pitch - leadsTo) <= reachAfter(pattern, maxLeap);
		const pitch = pickWeighted(range, range.map((pitch) => targets.includes(pitch % 12) && fits(pitch, played, reach) && isWithinReach(pitch) ? preference(pitch, played, center) * chordToneWeight(chord.includes(pitch % 12), start) * connection(pitch) * likeness(pitch) : 0), random);
		if (pitch === null) return null;
		played.push(pitch);
		resolving = passing.includes(pitch % 12) && !chord.includes(pitch % 12);
		reach = resolving ? 1 : reachAfter([{
			value,
			rest
		}], maxLeap);
		pitches.push(pitch);
	}
	return pitches;
}
var notesIn = (pitches) => pitches.filter((pitch) => pitch !== null);
/** 比八分音符短的音之後不能跳太遠。 */
function reachAfter(pattern, maxLeap) {
	const last = pattern?.findLast(({ rest }) => !rest);
	return last && durationOf(last.value) < 480 ? Math.min(TASTE.fastLeap, maxLeap) : maxLeap;
}
/** 重複的樂句：每一步的方向必須和原本相同，音越接近越好。 */
function resemblance(pitch, position, previous, { source, isRaised, isExact }) {
	const original = source[position];
	if (isExact) return pitch === original ? 1 : 0;
	const isFirst = position === 0;
	const originalStep = isFirst ? 0 : original - source[position - 1];
	if (!isFirst && Math.sign(pitch - previous) !== Math.sign(originalStep)) return 0;
	const wanted = !isRaised ? original : isFirst ? original + TASTE.raise : previous + originalStep;
	return Math.exp(-(((pitch - wanted) / TASTE.echoLooseness) ** 2) / 2);
}
/** 模仿段落的旋律：盡量照著高低起伏走，但要配合和弦，所以不強制。 */
function imitation(pitch, position, previous, model) {
	const original = model[position];
	return Math.exp(-(((pitch - original) / TASTE.contourLooseness) ** 2) / 2) * (position === 0 || Math.sign(pitch - previous) === Math.sign(original - model[position - 1]) ? 1 : TASTE.offContour);
}
/** 整段移動八度，讓平均的高度最接近把位音域的中央。 */
function nearRange(contour, range) {
	const pitches = contour.flat();
	const average = pitches.reduce((sum, pitch) => sum + pitch, 0) / pitches.length;
	const shift = 12 * Math.round(((range[0] + range.at(-1)) / 2 - average) / 12);
	return contour.map((bar) => bar.map((pitch) => pitch + shift));
}
/** 句尾可以停的音。問句不停在主音，聽起來還沒說完；全曲最後停在主音，和弦不含主音時停在和弦音。 */
function endingTones(chord, tonic, ending) {
	if (ending === "question") return chord.filter((tone) => tone !== tonic);
	return ending === "final" && chord.includes(tonic) ? [tonic] : chord;
}
/** 把位內旋律可用的音，由低到高。 */
var melodyRange = (frets) => Array.from({ length: 128 }, (_, pitch) => pitch).filter((pitch) => positionsFor(pitch, frets).some(({ string }) => string <= TASTE.lowestString));
/** 正拍之間的短音，彈完馬上接下一個音。 */
var isShortAndOffBeat = (start, value) => start % 960 !== 0 && durationOf(value) < 960;
/** 不超過最大跳進，也不連續四次彈同一個音。 */
function fits(pitch, played, maxLeap) {
	const previous = played.at(-1);
	if (previous === void 0) return true;
	const repeated = played.length >= 3 && played.slice(-3).every((earlier) => earlier === pitch);
	return Math.abs(pitch - previous) <= maxLeap && !repeated;
}
function preference(pitch, played, center) {
	const nearCenter = Math.exp(-(((pitch - center) / TASTE.spread) ** 2) / 2);
	const [beforePrevious, previous] = [played.at(-2), played.at(-1)];
	if (previous === void 0) return nearCenter;
	const step = pitch - previous;
	const smoothness = TASTE.intervals[Math.abs(step)] ?? TASTE.wideLeap;
	const lastStep = beforePrevious === void 0 ? 0 : previous - beforePrevious;
	if (step === 0 || lastStep === 0) return nearCenter * smoothness;
	const sameDirection = Math.sign(step) === Math.sign(lastStep);
	if (Math.abs(lastStep) < TASTE.leap) return nearCenter * smoothness * (sameDirection ? TASTE.flow : pitch === beforePrevious ? TASTE.zigzag : 1);
	return nearCenter * smoothness * (sameDirection ? TASTE.keepGoing : TASTE.turnBack);
}
var chordToneWeight = (isChordTone, start) => {
	if (!isChordTone) return 1;
	return start === 1920 ? TASTE.strongBeatChordTone : TASTE.chordTone;
};
function pickWeighted(items, weights, random) {
	const total = weights.reduce((sum, weight) => sum + weight, 0);
	if (total === 0) return null;
	let remaining = random() * total;
	for (const [index, weight] of weights.entries()) {
		remaining -= weight;
		if (weight > 0 && remaining < 0) return items[index];
	}
	return items[weights.findLastIndex((weight) => weight > 0)];
}
// src/generation/slurs.ts
/** 撥一次弦之後最多連幾個音；再多聲音會太小 */
var LONGEST_RUN = 2;
/** 滑音最多滑幾格，才不會離開把位 */
var LONGEST_SLIDE = 2;
/** 可以滑的地方，有多少比例用滑音 */
var SLIDE_SHARE = .6;
/** 能不能只用左手連過去：同一條弦的不同格、不落在正拍，而且前一個音還沒變小聲。 */
var canSlur = ({ from, fromValue, to, start }) => from.string === to.string && from.fret !== to.fret && start % 960 !== 0 && durationOf(fromValue) <= 960;
/** 滑音要有時間滑，所以出發的音至少是八分音符；空弦沒有手指可滑。 */
var canSlide = ({ from, fromValue, to }) => from.fret > 0 && to.fret > from.fret && to.fret - from.fret <= LONGEST_SLIDE && durationOf(fromValue) >= 480;
/** 在一小節的旋律中，把能連的音連起來。 */
function addSlurs(melody, random) {
	let run = 0;
	return melody.map((event, index) => {
		const slur = run < LONGEST_RUN ? slurBetween(event, melody[index + 1], run, random) : null;
		if (!slur) {
			run = 0;
			return event;
		}
		run = slur === "slide" ? LONGEST_RUN : run + 1;
		return {
			...event,
			slur
		};
	});
}
function slurBetween(event, next, run, random) {
	if (event.kind === "rest" || next?.kind !== "note") return null;
	const move = {
		from: event.position,
		fromValue: event.value,
		to: next.position,
		start: next.start
	};
	if (!canSlur(move)) return null;
	if (run === 0 && canSlide(move) && random() < SLIDE_SHARE) return "slide";
	return move.to.fret > move.from.fret ? "hammerOn" : "pullOff";
}
var countSlurs = (bars) => bars.flatMap(({ melody }) => melody).filter((event) => event.kind === "note" && event.slur).length;
// src/generation/melodyGoals.ts
var unchanged = {
	rhythmsFrom: (rhythms) => rhythms,
	moveWeight: () => 1,
	articulate: (melody) => melody,
	isPractised: () => true
};
/** 數字越大，該目標的動作越常出現，依試彈結果調整。 */
var CROSSING = 3;
var SLURRING = 5;
var MELODY_GOALS = {
	none: unchanged,
	alternatePicking: {
		...unchanged,
		rhythmsFrom: busier,
		moveWeight: ({ from, to }) => from.string === to.string ? 1 : CROSSING
	},
	legato: {
		...unchanged,
		rhythmsFrom: busier,
		moveWeight: (move) => canSlur(move) ? SLURRING : 1,
		articulate: addSlurs,
		isPractised: (bars) => countSlurs(bars) >= bars.length
	}
};
/** 短音越多的節奏型越常抽到；沒有短音的不用。有 n 個短音就放 n² 份。 */
function busier({ phrase, ending }) {
	return {
		phrase: byShortNotes(phrase),
		ending: byShortNotes(ending)
	};
}
var byShortNotes = (patterns) => patterns.flatMap((pattern) => Array(shortNotes(pattern) ** 2).fill(pattern));
var shortNotes = (pattern) => pattern.filter(({ rest, value }) => !rest && durationOf(value) < 960).length;
// src/generation/phraseForm.ts
var motif = { rhythm: "a" };
var question = {
	rhythm: "b",
	ending: "question"
};
var answer = (rhythm) => ({
	rhythm,
	ending: "answer"
});
var inBridge = (plan) => ({
	...plan,
	isBridge: true
});
var echo = (source, plan) => ({
	...plan,
	echoes: source
});
/** 照唱 32 小節的 A 段，結尾另外安排。 */
var THEME = [
	motif,
	question,
	motif,
	answer("c"),
	motif,
	question,
	{ rhythm: "d" }
].map((plan, bar) => echo(bar, plan));
/**
* 各種長度的樂句安排。開頭 2 小節是整首的主題，之後重複、變化，再收尾。
* 好記的關鍵是重複，所以有一半以上的小節直接來自主題。
*/
var PHRASE_FORMS = {
	4: [
		motif,
		question,
		{
			...echo(0, motif),
			isRaised: true,
			isPeak: true
		},
		answer("c")
	],
	8: [
		motif,
		question,
		echo(0, motif),
		answer("c"),
		echo(0, motif),
		echo(1, question),
		{
			rhythm: "d",
			isPeak: true
		},
		answer("e")
	],
	12: [
		motif,
		question,
		echo(0, motif),
		answer("c"),
		echo(0, motif),
		echo(1, question),
		echo(2, motif),
		echo(3, answer("c")),
		{
			rhythm: "d",
			isPeak: true
		},
		echo(8, { rhythm: "d" }),
		echo(0, motif),
		answer("e")
	],
	16: [
		motif,
		question,
		echo(0, motif),
		answer("c"),
		echo(0, motif),
		echo(1, question),
		echo(2, motif),
		echo(3, answer("c")),
		inBridge({ rhythm: "d" }),
		inBridge({
			rhythm: "e",
			ending: "question"
		}),
		inBridge({
			...echo(8, { rhythm: "d" }),
			isRaised: true,
			isPeak: true
		}),
		inBridge({
			rhythm: "e",
			ending: "question"
		}),
		echo(0, motif),
		echo(1, question),
		echo(2, motif),
		answer("f")
	],
	32: [
		motif,
		question,
		echo(0, motif),
		answer("c"),
		echo(0, motif),
		echo(1, question),
		{ rhythm: "d" },
		{
			rhythm: "e",
			ending: "question"
		},
		...THEME,
		answer("f"),
		inBridge({ rhythm: "g" }),
		inBridge({
			rhythm: "h",
			ending: "question"
		}),
		inBridge(echo(16, { rhythm: "g" })),
		inBridge({
			rhythm: "h",
			ending: "question"
		}),
		inBridge(echo(16, { rhythm: "g" })),
		inBridge(echo(17, {
			rhythm: "h",
			ending: "question"
		})),
		inBridge({
			...echo(16, { rhythm: "g" }),
			isRaised: true,
			isPeak: true
		}),
		inBridge({
			rhythm: "h",
			ending: "question"
		}),
		...THEME,
		answer("i")
	]
};
// src/generation/phraseReference.ts
/** 簡譜的「1」不加點時是 C3 到 B3 之間的主音（實音），和譜上顯示的相同。 */
var LOWEST_TONIC = 48;
var tonicOf = (key) => LOWEST_TONIC + pitchClassOf(key);
var rhythmOf = (bar) => bar.map(({ value, pitch }) => ({
	value,
	rest: pitch === null
}));
/** 搖擺只移動八分音符的反拍，會和十六分音符撞在一起，所以有十六分音符時改用直拍。 */
var feelFor = (feel, values) => values.some(({ base }) => base === 16) ? "straight" : feel;
/**
* 依序重複段落的每一小節，直到填滿整首。樂句安排照舊，但只重複節奏相同的小節，
* 所以段落第一次出現時每小節都有自己的旋律，之後才回到主題。
* 模仿旋律走向時，最高點由段落決定，不再另外指定，否則兩者會互相衝突而找不到旋律。
*/
function arrange({ notes, likeness }, key, form) {
	const bars = barsOf(notes);
	const isFree = likeness === "rhythm";
	const barFor = (index) => bars[index % bars.length];
	return {
		rhythm: form.map((_, index) => rhythmOf(barFor(index))),
		form: form.map(({ echoes, isRaised, isPeak, ...plan }, index) => ({
			...plan,
			...echoes !== void 0 && barFor(echoes) === barFor(index) && {
				echoes,
				isRaised: isRaised ?? false
			},
			...isPeak && isFree && barFor(index).some(({ pitch }) => pitch) && { isPeak }
		})),
		...!isFree && { contour: form.map((_, index) => barFor(index).flatMap(({ pitch }) => pitch ? [tonicOf(key) + semitonesOf(pitch)] : [])) }
	};
}
// src/generation/baseHarmony.ts
var TRIADS = {
	major: "major",
	minor: "minor",
	dominant7: "major",
	minor7: "minor",
	major7: "major",
	add9: "major"
};
/** 段落指定的和弦。選三和弦時簡化，選七和弦時加七音，其餘照原本寫的。 */
function shapesFor(chords, { key, chordColor, chordVoicing }) {
	const scale = majorScale(key);
	return chords.map((written) => {
		const triad = {
			degree: written.degree,
			quality: TRIADS[written.quality]
		};
		const seventh = written.quality === "dominant7" ? written : withSeventh(triad);
		const similar = [
			{
				triad,
				seventh,
				added: written
			}[chordColor],
			triad,
			seventh
		].map((chord) => chordSymbol(toChord(chord, scale)));
		const find = (shapes) => similar.flatMap((symbol) => shapes.find(({ chord }) => chordSymbol(chord) === symbol) ?? [])[0];
		return (chordVoicing === "open" ? find(OPEN_CHORDS) : void 0) ?? find(BARRE_CHORDS);
	});
}
// src/generation/neck.ts
/** 選定的把位彈不到時依序改試的八度與把位。 */
var OCTAVES = [
	0,
	-12,
	12
];
/** 每小節各自移動時可以移多少 */
var FOLDS = [
	0,
	-12,
	12,
	-24,
	24
];
var POSITIONS = Object.keys(POSITION_FRETS);
/** 依序找出彈得到整段旋律的把位與八度；移動的是整段，不會只移一個音。 */
function placements(line, wanted) {
	return [wanted, ...POSITIONS.filter((other) => other !== wanted)].flatMap((position) => OCTAVES.flatMap((octave) => {
		const pitches = line.map((bar) => bar.map((pitch) => pitch === null ? null : pitch + octave));
		const fingering = solveFingering(pitches.flat().filter((pitch) => pitch !== null), POSITION_FRETS[position]);
		return fingering ? [{
			position,
			pitches,
			fingering
		}] : [];
	}));
}
/**
* 整段放不進任何把位時的退路：每小節各自移動八度，小節內的音程不變。
* 盡量和前一小節移動得一樣多，只在必要時改變。
*/
function foldedPlacement(line, wanted) {
	for (const position of [wanted, ...POSITIONS.filter((other) => other !== wanted)]) {
		let previous = 0;
		const pitches = [];
		for (const bar of line) {
			const moved = [previous, ...FOLDS.filter((octave) => octave !== previous)].map((octave) => ({
				octave,
				notes: bar.map((pitch) => pitch === null ? null : pitch + octave)
			})).find(({ notes }) => solveFingering(notes.filter((pitch) => pitch !== null), POSITION_FRETS[position]));
			if (!moved) break;
			previous = moved.octave;
			pitches.push(moved.notes);
		}
		if (pitches.length < line.length) continue;
		return {
			position,
			pitches,
			fingering: solveFingering(pitches.flat().filter((pitch) => pitch !== null), POSITION_FRETS[position])
		};
	}
	return null;
}
// src/generation/phraseExercise.ts
/** 鋼琴黑鍵上的音才有升、降兩種寫法；其餘的音，例如 G 調的降 7（F），由調號決定。 */
var BLACK_KEYS = [
	1,
	3,
	6,
	8,
	10
];
var spelled = (event, { pitch }) => event.kind === "note" && pitch && pitch.alter !== 0 && BLACK_KEYS.includes(event.pitch % 12) ? {
	...event,
	spelling: pitch.alter > 0 ? "sharp" : "flat"
} : event;
/** 這個調沒有可用的和弦時是 null。每小節選涵蓋最多旋律音的和弦，第 1 拍的音加倍計算。整小節休止時沿用前一個和弦。 */
function harmonize(bars, pitches, genre, settings) {
	const chords = playableChords({
		key: settings.key,
		...harmonyFor(genre, settings)
	});
	if (chords.length === 0) return null;
	const chosen = [];
	bars.forEach((bar, index) => {
		const timed = inSequence(bar);
		const fit = ({ chord }) => {
			const tones = chordTones(chord);
			return timed.reduce((sum, { start, value }, place) => {
				const pitch = pitches[index][place];
				if (pitch === null || !tones.includes(pitch % 12)) return sum;
				return sum + durationOf(value) * (start < 960 ? 2 : 1);
			}, 0);
		};
		const best = chords.reduce((a, b) => fit(b) > fit(a) ? b : a);
		chosen.push(fit(best) > 0 ? best : chosen.at(-1) ?? best);
	});
	return chosen;
}
// src/generation/melodyVariation.ts
var plain = (base) => ({
	base,
	dotted: false,
	triplet: false
});
var [quarter, eighth] = [plain(4), plain(8)];
/** 每小節最多加花幾次、每個可以加花的地方有多少機會。 */
var EMBELLISH = {
	most: 2,
	chance: .6
};
/**
* 保留段落原本的旋律，依長度重複、依程度改變難度：
* 初階把細碎與切分的節奏化簡；中階照原本，但大部分小節都簡單時，在簡單的小節加花，才和初階有差別。重複的段落都加花，聽起來才不單調。
*/
function composeVariation(request, genre, random) {
	const { key, barCount, level, reference } = request;
	const written = barsOf(reference.notes);
	const bars = level === "beginner" ? written.map(simplify) : written;
	const isSimple = written.map((bar) => JSON.stringify(simplify(bar)) === JSON.stringify(bar));
	const needsMore = level !== "beginner" && isSimple.filter(Boolean).length > written.length / 2;
	const tonic = tonicOf(key);
	const toLine = (notes) => notes.map((bar) => bar.map(({ pitch }) => pitch && tonic + semitonesOf(pitch)));
	const chords = reference.chords ?? toDegrees(harmonize(written, toLine(written), genre, request), key);
	if (!chords) return null;
	const simple = repeated(bars, chords, barCount);
	const { bridge } = harmonyFor(genre, request);
	const plans = barCount === WITH_BRIDGE && SECTION % bars.length === 0 && bridge ? [insertBridge(simple, bridge), simple] : [simple];
	const songOf = (plan, isEmbellished) => plan.map(({ notes, source }, bar) => {
		const isVaried = isEmbellished && (bar >= bars.length || needsMore && isSimple[source]);
		const next = plan[bar + 1]?.notes[0]?.pitch ?? null;
		return isVaried && bar < barCount - 1 ? embellish(notes, next, random) : notes;
	});
	const finish = (plan, song, place) => perform(request, genre, random, song, place, shapesFor(plan.map(({ chord }) => chord), request));
	for (const plan of plans) {
		const song = songOf(plan, true);
		const [place] = placements(toLine(song), request.position);
		if (place) return finish(plan, song, place);
	}
	for (const isEmbellished of [true, false]) {
		const song = songOf(simple, isEmbellished);
		const place = foldedPlacement(toLine(song), request.position);
		if (place) return finish(simple, song, place);
	}
	return null;
}
/** 把排好的音、把位與和弦變成曲子。 */
function perform(request, genre, random, song, place, chords) {
	const upcoming = place.fingering.values();
	const play = articulated(MELODY_GOALS[request.melodyGoal].articulate, random);
	return {
		request: {
			...request,
			position: place.position
		},
		generatorVersion: "8",
		feel: feelFor(genre.feel, song.flat().map(({ value }) => value)),
		bars: accompany(chords, genre, request.accompaniment).map((played, bar) => ({
			melody: play(toMelody(rhythmOf(song[bar]), place.pitches[bar], upcoming).map((event, index) => spelled(event, song[bar][index]))),
			...played
		}))
	};
}
/** 每段幾小節、幾小節的曲子才換段。 */
var SECTION = 8;
var WITH_BRIDGE = 32;
/** B 段每小節取自主題的哪一小節：動機連續出現，第 4、8 小節用句尾。 */
var BRIDGE_SOURCES = [
	0,
	1,
	0,
	3,
	4,
	5,
	4,
	3
];
/** 依序重複段落。一定用原本的最後一小節收尾，長度不是整數倍時也聽得出結束。 */
function repeated(bars, chords, barCount) {
	return Array.from({ length: barCount }, (_, bar) => {
		const source = bar === barCount - 1 ? bars.length - 1 : bar % bars.length;
		return {
			source,
			notes: bars[source],
			chord: chords[source]
		};
	});
}
/**
* A A B A 的 B 段：用主題的動機做模進，隨新的和弦整小節上下移動。
* 在音階上移動的級數和和弦相同，所以原本的和弦音移動後仍是和弦音。
*/
function insertBridge(plan, progression) {
	const steps = plan.flatMap(({ notes }) => stepsOf(notes));
	const [lowest, highest] = [Math.min(...steps), Math.max(...steps)];
	const result = [...plan];
	for (const [index, place] of BRIDGE_SOURCES.entries()) {
		const from = plan[place];
		const chord = progression[index % progression.length];
		const up = (chord.degree - from.chord.degree + 7) % 7;
		const previous = stepsOf(result[16 + index - 1].notes).at(-1);
		const range = stepsOf(from.notes);
		/** 先求不超出主題的音域，再求和前一個音接得近 */
		const cost = (move) => {
			return range.reduce((sum, step) => sum + Math.max(0, lowest - step - move, step + move - highest), 0) * 10 + Math.abs((range[0] ?? 0) + move - (previous ?? range[0] ?? 0));
		};
		const move = cost(up - 7) < cost(up) ? up - 7 : up;
		result[16 + index] = {
			source: from.source,
			notes: move === 0 ? from.notes : shifted(from.notes, move),
			chord
		};
	}
	return result;
}
var stepsOf = (notes) => notes.flatMap(({ pitch }) => pitch ? [stepOf(pitch)] : []);
var shifted = (notes, move) => notes.map(({ value, pitch }) => ({
	value,
	pitch: pitch && toPitch(stepOf(pitch) + move)
}));
var toDegrees = (shapes, key) => shapes?.map(({ chord: { root, quality } }) => ({
	degree: majorScale(key).indexOf(root) + 1,
	quality
})) ?? null;
var isPlain = ({ value }, base) => value.base === base && !value.dotted && !value.triplet;
var lengthOf = (notes) => notes.reduce((sum, { value }) => sum + durationOf(value), 0);
/** 幾拍的音用哪個時值。 */
var BEATS = [
	quarter,
	plain(2),
	{
		...plain(2),
		dotted: true
	},
	plain(1)
];
/** 化簡成初階的節奏：一拍內只有四分或兩個八分，其餘的音都從正拍開始，不切分。 */
function simplify(bar) {
	const simple = [];
	let group = [];
	for (const note of bar) {
		group.push(note);
		if (lengthOf(group) % 960 !== 0) continue;
		const isEighths = group.length === 2 && group.every((each) => isPlain(each, 8));
		simple.push(...group.length === 1 || isEighths ? group : onBeats(group));
		group = [];
	}
	return simple;
}
/** 每拍只留一個音，就是在這一拍中最先開始的；沒有音開始的拍，由前一個音延長。 */
function onBeats(notes) {
	const timed = inSequence(notes);
	const held = [];
	for (let beat = 0; beat * 960 < lengthOf(notes); beat++) {
		const started = timed.filter(({ start }) => Math.floor(start / 960) === beat);
		if (started.length === 0) held.at(-1).beats++;
		else held.push({
			pitch: started.find(({ pitch }) => pitch)?.pitch ?? null,
			beats: 1
		});
	}
	return held.map(({ pitch, beats }) => ({
		value: BEATS[beats - 1],
		pitch
	}));
}
/** 音階上的位置，中間的 1 是 0。 */
var stepOf = ({ degree, octave }) => degree - 1 + 7 * octave;
var toPitch = (step) => ({
	degree: (step % 7 + 7) % 7 + 1,
	alter: 0,
	octave: Math.floor(step / 7)
});
/** 把幾個四分音符分成兩個八分：原本的音仍在正拍，後面加一個走向下一個音的音。 */
function embellish(bar, nextBar, random) {
	const places = bar.flatMap((note, index) => {
		const next = index + 1 < bar.length ? bar[index + 1].pitch : nextBar;
		const added = isPlain(note, 4) && note.pitch && next ? between(note.pitch, next) : null;
		return added ? [{
			index,
			added
		}] : [];
	});
	const chosen = /* @__PURE__ */ new Map();
	while (places.length > 0 && chosen.size < EMBELLISH.most) {
		const place = pick(places, random);
		places.splice(places.indexOf(place), 1);
		if (random() < EMBELLISH.chance) chosen.set(place.index, place.added);
	}
	return inSequence(bar).flatMap(({ value, pitch }, index) => {
		const added = chosen.get(index);
		return added ? [{
			value: eighth,
			pitch
		}, {
			value: eighth,
			pitch: added
		}] : [{
			value,
			pitch
		}];
	});
}
/** 兩音之間加什麼：相同時加上方的鄰音，相差三度以上時由隔壁的音走過去；已經是級進就不加。 */
function between(from, to) {
	if (from.alter !== 0 || to.alter !== 0) return null;
	const distance = stepOf(to) - stepOf(from);
	if (Math.abs(distance) === 1) return null;
	const step = distance === 0 ? stepOf(from) + 1 : stepOf(to) - Math.sign(distance);
	return step >= -7 && step < 14 ? toPitch(step) : null;
}
// src/generation/rhythmGenerator.ts
/** 問句的句尾至少幾個音，才聽得出是一句話 */
var QUESTION_NOTES = 3;
/** 依樂句安排選節奏：相同代號用同一個節奏，樂句中間的不同代號用不同的節奏。 */
function generateRhythm(form, { phrase, ending }, random) {
	const chosen = /* @__PURE__ */ new Map();
	const questions = ending.filter((pattern) => pattern.filter(({ rest }) => !rest).length >= QUESTION_NOTES);
	return form.map((plan) => {
		const used = [...chosen.values()];
		const candidates = !plan.ending ? phrase.filter((pattern) => !used.includes(pattern)) : plan.ending === "question" ? questions : ending;
		const pattern = chosen.get(plan.rhythm) ?? pick(candidates, random);
		chosen.set(plan.rhythm, pattern);
		return pattern;
	});
}
// src/generation/generateExercise.ts
/** 長的曲子條件多，一次成功的機會約三分之一；每次不到 1 毫秒，所以多試幾次 */
var MAX_ATTEMPTS = 100;
/** 參考的段落節奏特別時，最高點不一定排得進去；試完之後放寬這一項，再試這麼多次 */
var RELAXED_ATTEMPTS = 400;
/** 由設定產生一首曲子（設計規劃 5.1）。不合格的曲子不會回傳，只說明原因。 */
function generateExercise(request) {
	const genre = GENRES[request.genre];
	const limits = LEVELS[request.level];
	if (!genre) return failure("這個曲風尚未提供");
	if (!limits) return failure("這個程度尚未提供");
	const conflict = findConflict(request, genre, limits);
	if (conflict) return failure(conflict);
	const random = seededRandom(request.seed);
	const { isPractised } = MELODY_GOALS[request.melodyGoal];
	/** 參考的段落可能沒有短音，練不到旋律目標；這時照段落的節奏，不強求目標 */
	let fallback = null;
	const attempts = MAX_ATTEMPTS + (request.reference ? RELAXED_ATTEMPTS : 0);
	for (let attempt = 0; attempt < attempts && !(fallback && attempt >= MAX_ATTEMPTS); attempt++) {
		const exercise = request.reference?.likeness === "melody" ? composeVariation({
			...request,
			reference: request.reference
		}, genre, random) : compose(request, genre, limits, random, attempt < MAX_ATTEMPTS);
		if (!exercise || findViolations(exercise).length > 0) continue;
		if (isPractised(exercise.bars)) return {
			ok: true,
			exercise
		};
		if (request.reference) fallback ??= exercise;
	}
	if (fallback) return {
		ok: true,
		exercise: fallback
	};
	if (request.reference?.likeness === "melody") return failure("段落有一小節的音域太寬，在這個調彈不到。請換一個調，或縮小那一小節最高與最低音的距離");
	const { min, max } = POSITION_FRETS[request.position];
	return failure(`在第 ${min}–${max} 格內試了 ${attempts} 次仍找不到合適的旋律，請換一首或改用其他把位`);
}
var failure = (reason) => ({
	ok: false,
	reason
});
/** 設定超出程度或曲風的範圍時，說明是哪一項。 */
function findConflict(request, genre, limits) {
	const { tempo, barCount, key } = request;
	if (!limits.chordVoicings.includes(request.chordVoicing)) return "這個程度不能選這種和弦按法";
	if (!genre.chordColors.includes(request.chordColor)) return "這個曲風不能選這種和弦色彩";
	if (!genre.accompaniments[request.accompaniment]) return "這個曲風不能選這種伴奏";
	if (!limits.positions.includes(request.position)) return "這個程度不能選這個把位";
	if (!limits.melodyGoals.includes(request.melodyGoal)) return "這個程度不能選這種旋律目標";
	if (tempo < limits.tempo.min || tempo > limits.tempo.max) return `這個程度的速度範圍是 ${limits.tempo.min}–${limits.tempo.max} BPM`;
	if (!genre.barCounts.includes(barCount)) return `這個曲風的小節數可以是 ${genre.barCounts.join("、")}`;
	if (request.reference && !isComplete(request.reference.notes)) return "參考的段落每一小節都要填滿";
	return hasPlayableProgression(request, genre) ? null : `${key} 調沒有可用的和弦進行`;
}
function hasPlayableProgression(request, genre) {
	try {
		return playableProgressions({
			key: request.key,
			...harmonyFor(genre, request)
		}).length > 0;
	} catch {
		return false;
	}
}
function compose(request, genre, { maxLeap }, random, hasPeak) {
	const { key, barCount, reference } = request;
	const frets = POSITION_FRETS[request.position];
	const arranged = reference && arrange(reference, key, PHRASE_FORMS[barCount]);
	const planned = arranged?.form ?? PHRASE_FORMS[barCount];
	const form = hasPeak ? planned : planned.map((plan) => ({
		...plan,
		isPeak: false
	}));
	const harmony = generateHarmony({
		key,
		form,
		...harmonyFor(genre, request)
	}, random);
	const { rhythmsFrom, moveWeight, articulate } = MELODY_GOALS[request.melodyGoal];
	const rhythm = arranged?.rhythm ?? generateRhythm(form, rhythmsFrom(genre.rhythms[request.level]), random);
	const chords = harmony.map(({ chord }) => chord);
	const { scale, passingTones, chordToneBeats } = genre;
	const melody = generateMelody({
		key,
		scale,
		passingTones,
		chordToneBeats,
		chords,
		rhythm,
		form,
		frets,
		maxLeap,
		moveWeight,
		contour: arranged?.contour
	}, random);
	if (!melody) return null;
	const positions = solveFingering(melody.flat().filter((pitch) => pitch !== null), frets);
	if (!positions) return null;
	const upcoming = positions.values();
	const play = articulated(articulate, random);
	const backing = accompany(harmony, genre, request.accompaniment);
	return {
		request,
		generatorVersion: "8",
		feel: feelFor(genre.feel, reference?.notes.map(({ value }) => value) ?? []),
		bars: backing.map((played, bar) => ({
			melody: play(toMelody(rhythm[bar], melody[bar], upcoming)),
			...played
		}))
	};
}
// src/generation/options.ts
/** 常用調（設計規劃 5.4）。實際可選的，還要看按法庫彈不彈得到。 */
var COMMON_KEYS = [
	"C",
	"G",
	"D",
	"A",
	"E"
];
/** 沒指定按法或色彩、或指定的不能選時，以第一個可選的計算。 */
function optionsFor(genreId, levelId, wanted = {}) {
	const genre = GENRES[genreId];
	const level = LEVELS[levelId];
	if (!genre || !level) throw new RangeError(`尚未提供：${genreId}、${levelId}`);
	const { barCounts } = genre;
	const { tempo, chordVoicings, positions, melodyGoals } = level;
	const chordVoicing = chosen(chordVoicings, wanted.chordVoicing);
	const keysWith = (chordColor) => {
		const harmony = harmonyFor(genre, {
			chordVoicing,
			chordColor
		});
		return COMMON_KEYS.filter((key) => playableProgressions({
			key,
			...harmony
		}).length > 0);
	};
	const chordColors = genre.chordColors.filter((color) => keysWith(color).length > 0);
	return {
		genres: Object.keys(GENRES),
		levels: Object.keys(LEVELS),
		chordVoicings,
		chordColors,
		positions,
		melodyGoals,
		accompaniments: Object.keys(genre.accompaniments),
		keys: keysWith(chosen(chordColors, wanted.chordColor)),
		tempo,
		barCounts,
		locked: {
			chordVoicings: lockedOptions(level, (limits) => limits.chordVoicings),
			positions: lockedOptions(level, (limits) => limits.positions),
			melodyGoals: lockedOptions(level, (limits) => limits.melodyGoals)
		}
	};
}
/** 其他程度有、這個程度沒有的選項。程度由低到高排列，所以最先遇到的就是開始提供的程度。 */
function lockedOptions(level, optionsOf) {
	const startsAt = /* @__PURE__ */ new Map();
	for (const [id, limits] of Object.entries(LEVELS)) for (const option of optionsOf(limits)) if (!startsAt.has(option)) startsAt.set(option, id);
	return [...startsAt].filter(([option]) => !optionsOf(level).includes(option)).map(([option, from]) => ({
		option,
		from
	}));
}
/** 想要的項目能選就用它，否則用第一個可選的。 */
var chosen = (options, wanted) => wanted !== void 0 && options.includes(wanted) ? wanted : options[0];
// src/application/exerciseStudio.ts
var DEFAULT_SETTINGS = {
	genre: "pop",
	level: "beginner",
	chordVoicing: "open",
	chordColor: "triad",
	accompaniment: "arpeggio",
	position: "open",
	melodyGoal: "none",
	key: "G",
	tempo: 80,
	barCount: 4
};
/** 換曲風或程度後，把不能選的設定換成第一個可選的，速度換成最接近的，其餘保留。 */
function withinOptions(settings) {
	const { keys, barCounts, tempo, chordVoicings, chordColors, accompaniments, positions, melodyGoals } = optionsFor(settings.genre, settings.level, settings);
	return {
		...settings,
		chordVoicing: chosen(chordVoicings, settings.chordVoicing),
		chordColor: chosen(chordColors, settings.chordColor),
		accompaniment: chosen(accompaniments, settings.accompaniment),
		position: chosen(positions, settings.position),
		melodyGoal: chosen(melodyGoals, settings.melodyGoal),
		key: chosen(keys, settings.key),
		tempo: Math.min(tempo.max, Math.max(tempo.min, settings.tempo)),
		barCount: chosen(barCounts, settings.barCount)
	};
}
// src/application/baseSettings.ts
/** 基底建議的設定，其餘沿用目前的選擇。可能超出目前的程度，例如初階最快只到 90 BPM。 */
function suggestedBy({ backing }, current = {}) {
	const { genre, key, tempo, accompaniment, chords } = backing;
	const level = current.level ?? DEFAULT_SETTINGS.level;
	const { barCounts, chordColors } = optionsFor(genre, level);
	const isTriads = chords.every(({ quality }) => quality === "major" || quality === "minor");
	const barCount = current.barCount ?? barCounts.find((count) => count >= chords.length) ?? barCounts.at(-1);
	return {
		...DEFAULT_SETTINGS,
		...current,
		level,
		genre,
		key,
		tempo,
		accompaniment,
		barCount,
		chordColor: chosen(chordColors, isTriads ? "triad" : "added")
	};
}
/** 不能選的換成可選的。 */
var settingsForBase = (base, current = {}) => withinOptions(suggestedBy(base, current));
// src/application/baseReview.ts
/** 比這寬的音域，一個把位彈不完 */
var COMFORTABLE_RANGE = 16;
var MAX_LEAP = 9;
/** 聽感方面的建議。不影響匯入，只幫寫基底的 AI 自我檢查。 */
function adviceFor({ notes, backing }) {
	const bars = barsOf(notes);
	const line = notes.flatMap(({ pitch }) => pitch ? [semitonesOf(pitch)] : []);
	const leaps = line.slice(1).filter((pitch, index) => Math.abs(pitch - line[index]) > MAX_LEAP).length;
	const rhythms = bars.map((bar) => JSON.stringify(bar.map(({ value, pitch }) => [value, pitch === null])));
	const repeated = rhythms.filter((rhythm, index) => rhythms.indexOf(rhythm) !== index).length;
	const tonic = pitchClassOf(backing.key);
	const scale = majorScale(backing.key);
	const offChord = bars.flatMap(([first], index) => {
		const { degree, quality } = backing.chords[index];
		const tones = chordTones({
			root: scale[degree - 1],
			quality
		});
		return first.pitch && !tones.includes(((tonic + semitonesOf(first.pitch)) % 12 + 12) % 12) ? [index + 1] : [];
	});
	const last = notes.findLast(({ pitch }) => pitch).pitch;
	const isMinorEnding = last.degree === 6 && backing.chords.at(-1).degree === 6;
	return [
		...Math.max(...line) - Math.min(...line) > COMFORTABLE_RANGE ? ["音域太寬，盡量在一個八度多一點以內"] : [],
		...leaps > 1 ? [`有 ${leaps} 處大跳超過六度，不容易唱，也不好彈`] : [],
		...bars.length >= 4 && repeated === 0 ? ["每小節節奏都不同，沒有重複的動機，會不好記"] : [],
		...bars.length >= 4 && repeated === bars.length - 1 ? ["每小節節奏都一樣，會單調"] : [],
		...offChord.length > bars.length / 4 ? [`第 ${offChord.join("、")} 小節的第一個音不在和弦內，聽起來會不穩`] : [],
		...([
			1,
			3,
			5
		].includes(last.degree) || isMinorEnding) && last.alter === 0 ? [] : ["最後一個音停在 1、3 或 5，才像結束"]
	];
}
/** 實際用每種程度與長度試產一次，回傳失敗的原因。 */
function trialProblems(base) {
	const { genre } = base.backing;
	const problems = optionsFor(genre, "beginner").levels.flatMap((level) => optionsFor(genre, level).barCounts.flatMap((barCount) => {
		const result = generateExercise({
			...settingsForBase(base, {
				level,
				barCount
			}),
			reference: {
				name: base.name,
				notes: base.notes,
				likeness: "melody",
				chords: base.backing.chords
			},
			seed: 0
		});
		return result.ok ? [] : [result.reason];
	}));
	return [...new Set(problems)];
}
// tools/validateBase.ts
/** 技能附的檢查工具，規則和網站匯入時是同一份程式。用 `npm run skill` 打包。 */
var files = argv.slice(2);
var print = (line) => stdout.write(`${line}\n`);
var isValid = files.length > 0;
if (files.length === 0) print("用法：node validate.mjs <基底檔案.json>…");
for (const file of files) isValid = validate(file) && isValid;
exit(isValid ? 0 : 1);
function validate(file) {
	const text = contentOf(file);
	if (text === null) {
		print(`${file}：不合格\n  錯誤：讀不到這個檔案，請確認路徑`);
		return false;
	}
	const result = readBases(text);
	const problems = result.ok ? result.bases.flatMap((base) => trialProblems(base).map((problem) => `「${base.name}」${problem}`)) : result.problems;
	print(`${file}：${problems.length === 0 ? "合格，可以匯入" : "不合格"}`);
	problems.forEach((problem) => print(`  錯誤：${problem}`));
	if (result.ok) result.bases.forEach((base) => adviceFor(base).forEach((advice) => print(`  建議：「${base.name}」${advice}`)));
	return problems.length === 0;
}
function contentOf(file) {
	try {
		return decodeText(readFileSync(file));
	} catch {
		return null;
	}
}
export {};
