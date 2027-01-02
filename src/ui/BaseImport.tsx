import { useId, useState } from 'react';
import { readBases } from '../application/baseFile';
import type { PhraseBook } from '../application/phraseBook';
import type { Phrase } from '../domain/phrase';

interface BaseImportProps {
  book: PhraseBook;
  /** 匯入後顯示最後一首 */
  onImported: (base: Phrase) => void;
}

/** 匯入 AI 技能寫好的基底：選檔案，或把內容貼上。 */
export function BaseImport({ book, onImported }: BaseImportProps) {
  const [text, setText] = useState('');
  const [problems, setProblems] = useState<readonly string[]>([]);
  const [imported, setImported] = useState<readonly string[]>([]);
  const textId = useId();
  const fileId = useId();
  const read = (content: string) => {
    const result = readBases(content);
    setProblems(result.ok ? [] : result.problems);
    setImported(result.ok ? result.bases.map(({ name }) => name) : []);
    if (!result.ok) return;
    setText('');
    const saved = result.bases.map((base) => book.import(base));
    onImported(saved.at(-1)!);
  };
  return (
    <details className="base-import">
      <summary>匯入基底</summary>
      <p className="hint">基底由 AI 技能「guitar-exercise-base」產生，匯入一次就會留著，之後用不同的程度與長度產生練習曲。</p>
      <div className="phrase-row">
        <label htmlFor={fileId}>選擇檔案</label>
        <input
          id={fileId}
          type="file"
          accept=".json,application/json"
          onChange={({ target }) => {
            const [file] = target.files ?? [];
            target.value = ''; // 改好之後再選同一個檔案，仍會讀取
            void file?.text().then(read);
          }}
        />
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          read(text);
        }}
      >
        <label htmlFor={textId}>或貼上內容</label>
        <textarea id={textId} rows={5} spellCheck={false} value={text} onChange={(event) => setText(event.target.value)} />
        <button type="submit" disabled={text.trim() === ''}>
          匯入
        </button>
      </form>
      {problems.length > 0 && (
        <div role="alert">
          沒有匯入。把下面的說明貼回給 AI，請它修正：
          <ul>
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      )}
      <p role="status" aria-label="匯入結果" className="hint">
        {imported.length > 0 && `已匯入「${imported.join('」「')}」。在設定面板的「參考我的段落」選它，就能產生不同程度與長度的練習曲。`}
      </p>
    </details>
  );
}
