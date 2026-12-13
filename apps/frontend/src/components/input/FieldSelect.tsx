import { Select, type SelectProps } from 'antd';
import './FieldSelect.scss';

type FieldSelectProps = SelectProps & {
  id: string;
  label?: string;
};

export default function FieldSelect({
  id,
  label,
  options,
  disabled,
  ...props
}: FieldSelectProps) {
  return (
    <div className="field-select-field">
      {label && <label htmlFor={id}>{label}</label>}

      <Select
        {...props}
        id={id}
        options={options}
        disabled={disabled || !options?.length}
        className="field-select"
      />
    </div>
  );
}