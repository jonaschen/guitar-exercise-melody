import { describe, expect, it } from 'vitest';
import { decodeText } from './baseText';

const text = '{ "name": "傍晚" }';
const utf16 = (isLittle: boolean, hasMark: boolean) => {
  const codes = [...(hasMark ? [0xfeff] : []), ...Array.from(text, (character) => character.charCodeAt(0))];
  return new Uint8Array(codes.flatMap((code) => (isLittle ? [code & 255, code >> 8] : [code >> 8, code & 255])));
};

describe('decodeText：Windows 上常見的編碼都讀得到', () => {
  it.each([
    ['UTF-8', new TextEncoder().encode(text)], ['UTF-8 加標記', new TextEncoder().encode(`\ufeff${text}`)],
    ['UTF-16 LE', utf16(true, true)], ['UTF-16 BE', utf16(false, true)], ['UTF-16 LE 沒有標記', utf16(true, false)], ['UTF-16 BE 沒有標記', utf16(false, false)],
  ])('%s', (_name, bytes) => expect(decodeText(bytes)).toBe(text));

  it('Big5', () => {
    expect(decodeText(new Uint8Array([0x7b, 0xa4, 0xa4, 0xa4, 0xe5, 0x7d]))).toBe('{中文}');
  });

  it('空的檔案與圖片檔不會出錯', () => {
    expect(decodeText(new Uint8Array())).toBe('');
    expect(typeof decodeText(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 255]))).toBe('string');
  });
});
