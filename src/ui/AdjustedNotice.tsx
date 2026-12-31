import type { ExerciseSettings } from '../application/exerciseStudio';
import { SETTING_LABELS } from './labels';

interface AdjustedNoticeProps {
  before: ExerciseSettings;
  after: ExerciseSettings;
  changed: readonly (keyof ExerciseSettings)[];
}

/** 不能用的設定被自動換掉時，說明改了哪些。外層一直都在，報讀軟體才會讀出新的內容。 */
export function AdjustedNotice({ before, after, changed }: AdjustedNoticeProps) {
  return (
    <div role="status" aria-label="自動更改的設定">
      {changed.length > 0 && (
        <div className="adjusted">
          已改成可用的設定：
          <ul>
            {changed.map((setting) => {
              const { name, valueOf } = SETTING_LABELS[setting];
              return <li key={setting}>{`${name}：${valueOf(before)} → ${valueOf(after)}`}</li>;
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
