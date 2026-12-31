import { useId } from 'react';
import type { Locked } from '../application/exerciseStudio';
import { LEVEL_LABELS } from './labels';

interface SelectFieldProps<T extends string> {
  label: string;
  options: readonly T[];
  /** 目前不能選的，列在後面並說明原因 */
  locked?: readonly Locked<T>[];
  value: T;
  labelOf: (option: T) => string;
  onChange: (option: T) => void;
}

/** 名稱在左、下拉選單在右的一列設定。 */
export function SelectField<T extends string>({
  label,
  options,
  locked = [],
  value,
  labelOf,
  onChange,
}: SelectFieldProps<T>) {
  const id = useId();
  return (
    <div className="select-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => (
          <option key={option} value={option}>
            {labelOf(option)}
          </option>
        ))}
        {locked.map(({ option, from }) => (
          <option key={option} value={option} disabled>
            {`${labelOf(option)}（${LEVEL_LABELS[from]}開始提供）`}
          </option>
        ))}
      </select>
    </div>
  );
}
