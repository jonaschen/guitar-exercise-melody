import { useId } from 'react';

interface ChoiceGroupProps<T extends string | number> {
  legend: string;
  options: readonly T[];
  value: T;
  labelOf: (option: T) => string;
  onChange: (option: T) => void;
}

/** 一組單選項目。用原生的 radio，鍵盤的方向鍵與 Tab 才能照常使用。 */
export function ChoiceGroup<T extends string | number>({
  legend,
  options,
  value,
  labelOf,
  onChange,
}: ChoiceGroupProps<T>) {
  const name = useId();
  return (
    <fieldset className="choice-group">
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option}>
          <input type="radio" name={name} checked={option === value} onChange={() => onChange(option)} />
          {labelOf(option)}
        </label>
      ))}
    </fieldset>
  );
}
