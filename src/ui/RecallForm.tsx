import { useId, useRef, useState } from 'react';
import { MAX_SEED, parseSeed } from '../application/exerciseStudio';

/** 用編號找回之前的曲子。設定也要和當時相同，所以沿用設定面板目前的選擇。 */
export function RecallForm({ onRecall }: { onRecall: (seed: number) => void }) {
  const [text, setText] = useState('');
  const [isInvalid, setIsInvalid] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const fieldId = useId();
  const hintId = useId();

  return (
    <form
      className="recall-form"
      aria-label="找回曲子"
      onSubmit={(event) => {
        event.preventDefault();
        const seed = parseSeed(text);
        setIsInvalid(seed === null);
        if (seed === null) return;
        field.current?.blur(); // 留在欄位裡的話，空白鍵不能播放
        onRecall(seed);
      }}
    >
      <label htmlFor={fieldId}>曲子編號</label>
      <div className="recall-row">
        <input
          ref={field}
          id={fieldId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          aria-invalid={isInvalid}
          aria-describedby={hintId}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit">找回這首</button>
      </div>
      <p id={hintId} className="hint" role={isInvalid ? 'alert' : undefined}>
        {isInvalid ? `編號是 0–${MAX_SEED} 的整數。` : '上方的設定要和那首曲子相同。'}
      </p>
    </form>
  );
}
