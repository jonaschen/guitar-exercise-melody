import { useId, useState } from 'react';
import { readBases, type ExerciseBase } from '../application/baseFile';
import { decodeText } from '../application/baseText';
import type { PhraseBook } from '../application/phraseBook';
import type { Phrase } from '../domain/phrase';

interface BaseImportProps {
  book: PhraseBook;
  /** 匯入後顯示最後一首 */
  onImported: (base: Phrase) => void;
}

const contentOf = ({ notes, backing }: Pick<Phrase, 'notes' | 'backing'>) => JSON.stringify([notes, backing]);

/** 匯入 AI 技能寫好的基底：選檔案，或把內容貼上。 */
export function BaseImport({ book, onImported }: BaseImportProps) {
  const [text, setText] = useState('');
  const [problems, setProblems] = useState<readonly string[]>([]);
  const [imported, setImported] = useState<readonly string[]>([]);
  const textId = useId();
  const fileId = useId();

  /** 同名的可能是修改過的版本，也可能是 AI 又取了一樣的名字，所以要問；一次匯入的幾首則一定都留著。 */
  const save = (bases: readonly ExerciseBase[]): Phrase[] => {
    const added = new Set<string>();
    return bases.map((base) => {
      const old = book.baseNamed(base.name);
      const isSame = old && contentOf(old) === contentOf(base);
      const keepsBoth =
        old !== undefined && !isSame &&
        (added.has(base.name) || !window.confirm(`已經有「${base.name}」這首基底。\n\n確定：用新的取代。\n取消：兩首都留著。`));
      added.add(base.name);
      return book.import(base, keepsBoth);
    });
  };
  /** 全部都合格才匯入，才不會弄不清楚哪幾首進去了。 */
  const read = (sources: readonly { name?: string; content: string }[]) => {
    const results = sources.map(({ name, content }) => ({ name, result: readBases(content) }));
    const found = results.flatMap(({ name, result }) =>
      result.ok ? [] : result.problems.map((problem) => (name && sources.length > 1 ? `${name}：${problem}` : problem)),
    );
    setProblems(found);
    setImported([]);
    if (found.length > 0) return;
    const saved = save(results.flatMap(({ result }) => (result.ok ? result.bases : [])));
    setImported(saved.map(({ name }) => name));
    setText('');
    onImported(saved.at(-1)!);
  };
  const readFiles = async (files: readonly File[]) => {
    if (files.length === 0) return; // 沒選就關掉
    try {
      read(await Promise.all(files.map(async (file) => ({ name: file.name, content: decodeText(new Uint8Array(await file.arrayBuffer())) }))));
    } catch {
      setImported([]);
      setProblems(['讀不到檔案，可能已經移動或刪除。請重新選擇，或改用貼上內容']);
    }
  };

  return (
    <details className="base-import">
      <summary>匯入基底</summary>
      <p className="hint">
        基底由 AI 技能「guitar-exercise-base」產生，匯入一次就會留在這個瀏覽器中，之後用不同的程度與長度產生練習曲。
        換瀏覽器或網址（包括連接埠）時要重新匯入，所以請留著檔案。
      </p>
      <div className="phrase-row">
        <label htmlFor={fileId}>選擇檔案</label>
        <input
          id={fileId}
          type="file"
          multiple
          accept=".json,.txt,.md,application/json,text/plain"
          onChange={({ target }) => {
            const files = [...(target.files ?? [])];
            target.value = ''; // 改好之後再選同一個檔案，仍會讀取
            void readFiles(files);
          }}
        />
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          read([{ content: text }]);
        }}
      >
        <label htmlFor={textId}>或貼上內容（可以連同 AI 的說明一起貼）</label>
        <textarea id={textId} rows={5} spellCheck={false} value={text} onChange={(event) => setText(event.target.value)} />
        <button type="submit" disabled={text.trim() === ''}>
          匯入
        </button>
      </form>
      {problems.length > 0 && (
        <div role="alert">
          沒有匯入。把下面的說明貼回給 AI，請它修正：
          <ul>
            {problems.map((problem, index) => (
              <li key={index}>{problem}</li>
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
