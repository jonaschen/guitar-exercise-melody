import { useId } from 'react';

interface SelectFieldProps<T extends string> {
  label: string;
  options: readonly T[];
  value: T;
  labelOf: (option: T) => string;
  onChange: (option: T) => void;
}

/** 名稱在左、下拉選單在右的一列設定。 */
export function SelectField<T extends string>({ label, options, value, labelOf, onChange }: SelectFieldProps<T>) {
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
      </select>
    </div>
  );
}
