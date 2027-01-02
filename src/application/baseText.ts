/** 比這長的內容不會是基底，不花時間找。一首約 3000 字，放得下六十首。 */
const MAX_LENGTH = 200_000;
/** 說明文字裡讀不成 JSON 的括號，最多容忍幾個。 */
const MAX_FAILURES = 50;

const OPENERS = '{[';
const CLOSERS = '}]';
const QUOTES = '"“”„＂';
/** 中文輸入法或聊天視窗換掉的標點。 */
const PUNCTUATION: Record<string, string> = { '｛': '{', '｝': '}', '［': '[', '］': ']', '：': ':', '，': ',', '\u00a0': ' ' };

/** 文字檔不一定是 UTF-8：Windows 的指令列會存成 UTF-16，舊的工具會存成 Big5。 */
export function decodeText(bytes: Uint8Array): string {
  const [first, second] = bytes;
  const encoding =
    first === 0xff && second === 0xfe ? 'utf-16le'
      : first === 0xfe && second === 0xff ? 'utf-16be'
        : second === 0 ? 'utf-16le' // 沒有標記，但英數字之間夾著 0
          : first === 0 ? 'utf-16be'
            : 'utf-8';
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('big5').decode(bytes);
  }
}

export interface FoundItems {
  /** 有 format 或 bars 的物件，依出現的順序 */
  items: Record<string, unknown>[];
  /** 看起來是基底，但讀不出來，例如少複製了一段 */
  isBroken: boolean;
}

/**
 * 由任何文字中找出基底。AI 的回答常夾著說明、程式碼標記，或分成好幾段，
 * 所以逐一找出成對的括號，不要求整份都是 JSON。
 */
export function findItems(text: string): FoundItems {
  const items: FoundItems['items'] = [];
  /** 沒有讀成基底的部分；裡面還有 "bars": [ 就是漏掉了一首 */
  let rest = '';
  let from = 0;
  let failures = text.length > MAX_LENGTH ? MAX_FAILURES : 0;
  for (let index = 0; index < text.length && failures < MAX_FAILURES; index++) {
    if (!OPENERS.includes(normal(text[index]!))) continue;
    const block = blockAt(text, index);
    const found = block && parsed(block.json);
    if (!found) {
      failures++; // 可能只是說明文字的括號，由下一個字繼續找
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
  return { items, isBroken: /["“”„＂]bars["“”„＂]\s*[:：]\s*[[［]/.test(rest) };
}

/** 不是 JSON 時是 null。 */
function parsed(json: string): FoundItems['items'] | null {
  try {
    return itemsIn(JSON.parse(json));
  } catch {
    return null;
  }
}

const normal = (character: string) => PUNCTUATION[character] ?? character;

/** 由左括號讀到成對的右括號，順便把標點換成標準的 JSON。沒有成對時是 null。 */
function blockAt(text: string, start: number): { json: string; end: number } | null {
  const output: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  for (let index = start; index < text.length; index++) {
    const raw = text[index]!;
    if (quote) {
      if (raw === '\\') output.push(raw, text[++index] ?? '');
      else if (quote === '"' ? raw === '"' : QUOTES.includes(raw)) {
        output.push('"');
        quote = null;
      } else output.push(raw < ' ' ? ' ' : raw); // 字串中的換行不合 JSON，多半是貼上時折行
      continue;
    }
    const character = normal(raw);
    if (QUOTES.includes(character)) {
      output.push('"');
      quote = character;
    } else if (text.startsWith('//', index)) {
      index = endOf(text, '\n', index) - 1;
    } else if (text.startsWith('/*', index)) {
      index = endOf(text, '*/', index) + 1;
    } else if (/[\u200b-\u200d\u2060\ufeff]/.test(character)) {
      continue; // 看不見的字元
    } else {
      if (CLOSERS.includes(character)) dropTrailingComma(output);
      output.push(character);
      if (OPENERS.includes(character)) depth++;
      if (CLOSERS.includes(character) && --depth === 0) return { json: output.join(''), end: index };
    }
  }
  return null;
}

const endOf = (text: string, mark: string, from: number) => {
  const found = text.indexOf(mark, from);
  return found === -1 ? text.length : found;
};

function dropTrailingComma(output: string[]): void {
  let last = output.length - 1;
  while (last >= 0 && output[last]!.trim() === '') last--;
  if (output[last] === ',') output.splice(last, 1);
}

/** 最外層可以是一首、一個陣列，或再包一層，例如 `{ "bases": [...] }`。 */
function itemsIn(data: unknown, depth = 0): Record<string, unknown>[] {
  if (typeof data !== 'object' || data === null || depth > 3) return [];
  if (Array.isArray(data)) return data.flatMap((each) => itemsIn(each, depth + 1));
  const fields = data as Record<string, unknown>;
  if ('bars' in fields || 'format' in fields) return [fields];
  return Object.values(fields).flatMap((each) => itemsIn(each, depth + 1));
}
