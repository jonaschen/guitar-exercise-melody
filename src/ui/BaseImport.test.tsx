import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PhraseBook } from '../application/phraseBook';
import { BaseImport } from './BaseImport';

afterEach(cleanup);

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
    fireEvent.change(screen.getByLabelText('或貼上內容'), { target: { value: text } });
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
    expect(screen.getByLabelText<HTMLTextAreaElement>('或貼上內容').value).toBe('');
    expect(screen.getByLabelText('匯入結果').textContent).toContain('已匯入「傍晚」');
  });

  it('有問題時不匯入，列出原因並保留內容；改好後提示消失', () => {
    const { paste, names } = setUp();
    paste(base('傍晚', '1:2'));
    expect(names()).toEqual([]);
    expect(screen.getByRole('alert').textContent).toContain('第 1 小節：只有 2 拍');
    expect(screen.getByLabelText<HTMLTextAreaElement>('或貼上內容').value).not.toBe('');
    paste(base('傍晚'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('選擇檔案也可以', async () => {
    const { names } = setUp();
    const file = new File([base('檔案')], 'a.json', { type: 'application/json' });
    Object.assign(file, { text: () => Promise.resolve(base('檔案')) }); // jsdom 沒有提供
    fireEvent.change(screen.getByLabelText('選擇檔案'), { target: { files: [file] } });
    await waitFor(() => expect(names()).toEqual(['檔案']));
  });
});
