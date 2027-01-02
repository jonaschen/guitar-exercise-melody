import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PhraseBook } from '../application/phraseBook';
import { BaseImport } from './BaseImport';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const base = (name: string, melody = '1:1') =>
  JSON.stringify({
    format: 'guitar-exercise-base', version: 1, name, genre: 'pop', key: 'D', tempo: 70, accompaniment: 'strum',
    bars: [{ chord: 'D', melody }],
  });
function setUp() {
  const book = new PhraseBook({ load: () => [], save: () => true });
  const onImported = vi.fn();
  render(<BaseImport book={book} onImported={onImported} />);
  const paste = (text: string) => {
    fireEvent.change(screen.getByLabelText(/或貼上內容/), { target: { value: text } });
    fireEvent.click(screen.getByText('匯入', { selector: 'button' }));
  };
  const names = () => book.getState().phrases.map(({ name }) => name);
  return { book, onImported, paste, names };
}

describe('BaseImport', () => {
  it('貼上內容匯入後存起來並顯示，輸入欄清空', () => {
    const { onImported, paste, names } = setUp();
    paste(base('傍晚'));
    expect(names()).toEqual(['傍晚']);
    expect(onImported).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 1, name: '傍晚' }));
    expect(screen.getByLabelText<HTMLTextAreaElement>(/或貼上內容/).value).toBe('');
    expect(screen.getByLabelText('匯入結果').textContent).toContain('已匯入「傍晚」');
  });

  it('有問題時不匯入，列出原因並保留內容；改好後提示消失', () => {
    const { paste, names } = setUp();
    paste(base('傍晚', '1:2'));
    expect(names()).toEqual([]);
    expect(screen.getByRole('alert').textContent).toContain('第 1 小節：只有 2 拍');
    expect(screen.getByLabelText<HTMLTextAreaElement>(/或貼上內容/).value).not.toBe('');
    paste(base('傍晚'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  const file = (name: string, content: string, bytes = new TextEncoder().encode(content)) =>
    Object.assign(new File([content], name), { arrayBuffer: () => Promise.resolve(bytes.buffer) }); // jsdom 沒有提供
  const choose = (...files: File[]) => fireEvent.change(screen.getByLabelText('選擇檔案'), { target: { files } });

  it('可以一次選好幾個檔案', async () => {
    const { names } = setUp();
    choose(file('a.json', base('一')), file('b.json', base('二')));
    await waitFor(() => expect(names()).toEqual(['一', '二']));
    expect(screen.getByLabelText('匯入結果').textContent).toContain('已匯入「一」「二」');
  });

  it('其中一個檔案有問題時都不匯入，並說明是哪個檔案', async () => {
    const { names } = setUp();
    choose(file('a.json', base('一')), file('b.json', base('二', '1:2')));
    expect((await screen.findByRole('alert')).textContent).toContain('b.json：第 1 小節');
    expect(names()).toEqual([]);
  });

  it('檔案讀不到時說明，不會沒有反應', async () => {
    setUp();
    choose(Object.assign(file('a.json', ''), { arrayBuffer: () => Promise.reject(new Error('gone')) }));
    expect((await screen.findByRole('alert')).textContent).toContain('讀不到檔案');
  });

  it('同名但內容不同時先問：可以取代，也可以兩首都留；內容相同就不問', () => {
    const { paste, names } = setUp();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    paste(base('夜'));
    paste(base('夜'));
    expect(confirm).not.toHaveBeenCalled();
    paste(base('夜', '3:1'));
    expect(names()).toEqual(['夜', '夜 2']);
    expect(screen.getByLabelText('匯入結果').textContent).toContain('已匯入「夜 2」');
    confirm.mockReturnValue(true);
    paste(base('夜', '5:1'));
    expect(names()).toEqual(['夜', '夜 2']);
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('一次匯入的幾首同名時都留著，不用問', () => {
    const { paste, names } = setUp();
    const confirm = vi.spyOn(window, 'confirm');
    paste(`[${base('夜')},${base('夜', '3:1')}]`);
    expect(names()).toEqual(['夜', '夜 2']);
    expect(confirm).not.toHaveBeenCalled();
  });
});
