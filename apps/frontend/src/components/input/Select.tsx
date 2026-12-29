'use client';

import { CheckOutlined, DownOutlined } from '@ant-design/icons';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import './Input.scss';
import './Select.scss';
import InputMessage from './InputMessage';

export type SelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

// Looks like an Input (label, icon, message, error...), but the list of options
// is a styled panel instead of the browser's native menu.
type SelectProps = {
  id?: string;
  /** Submitted with the form, through a hidden input. */
  name?: string;
  label: string;
  options: SelectOption[];
  /**
   * Shown while no option is chosen (empty value). Unless the field is
   * required, it is also listed first, to clear the choice.
   */
  placeholder?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  icon?: ReactNode;
  message?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  wrapperClassName?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
};

export default function Select({
  id,
  name,
  label,
  options: choices,
  placeholder,
  value,
  defaultValue = '',
  onChange,
  icon,
  message,
  error,
  required,
  disabled,
  className,
  wrapperClassName,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}: SelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const listId = `${fieldId}-listbox`;
  const messageId = `${fieldId}-${error ? 'error' : 'message'}`;

  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  // An optional select can go back to "nothing chosen": the placeholder is
  // then the first entry of the list.
  const options: SelectOption[] =
    placeholder !== undefined && !required
      ? [{ value: '', label: placeholder }, ...choices]
      : choices;

  const currentValue = value ?? internalValue;
  const selectedIndex = options.findIndex(
    (option) => option.value === currentValue,
  );
  const selectedOption = options[selectedIndex];

  const findEnabled = (from: number, step: 1 | -1) => {
    for (let i = from; i >= 0 && i < options.length; i += step) {
      if (!options[i].disabled) return i;
    }
    return -1;
  };

  const openList = () => {
    if (disabled) return;
    setActiveIndex(
      selectedIndex >= 0 && !options[selectedIndex].disabled
        ? selectedIndex
        : findEnabled(0, 1),
    );
    setIsOpen(true);
  };

  const closeList = () => setIsOpen(false);

  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;

    if (value === undefined) setInternalValue(option.value);
    onChange?.(option.value);
    closeList();
    buttonRef.current?.focus();
  };

  const moveActive = (step: 1 | -1) => {
    const next = findEnabled(activeIndex + step, step);
    if (next >= 0) setActiveIndex(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        if (!isOpen) openList();
        else moveActive(event.key === 'ArrowDown' ? 1 : -1);
        break;
      case 'Home':
      case 'End':
        if (!isOpen) break;
        event.preventDefault();
        setActiveIndex(
          event.key === 'Home'
            ? findEnabled(0, 1)
            : findEnabled(options.length - 1, -1),
        );
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (isOpen) choose(activeIndex);
        else openList();
        break;
      case 'Escape':
        if (!isOpen) break;
        event.preventDefault();
        closeList();
        break;
      case 'Tab':
        closeList();
        break;
    }
  };

  // Close when clicking anywhere outside the field.
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOpen]);

  // Keep the keyboard-highlighted option visible in a long list.
  useEffect(() => {
    if (isOpen && activeIndex >= 0) {
      document
        .getElementById(`${listId}-${activeIndex}`)
        ?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [isOpen, activeIndex, listId]);

  const isPlaceholderShown = !selectedOption || selectedOption.value === '';

  return (
    <div
      ref={containerRef}
      className={['field', wrapperClassName].filter(Boolean).join(' ')}
    >
      <label htmlFor={fieldId}>
        {label}
        {required && (
          <span className={'required'} aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </label>
      <div className={'wrapper'}>
        {icon && (
          <span className={'icon'} aria-hidden="true">
            {icon}
          </span>
        )}
        <button
          ref={buttonRef}
          id={fieldId}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-activedescendant={
            isOpen && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined
          }
          aria-required={required}
          aria-invalid={ariaInvalid}
          aria-describedby={
            ariaDescribedBy ?? (error || message ? messageId : undefined)
          }
          disabled={disabled}
          onClick={() => (isOpen ? closeList() : openList())}
          onKeyDown={handleKeyDown}
          className={[
            'input',
            'input--select',
            icon && 'input--with-icon',
            isPlaceholderShown && 'input--placeholder',
            isOpen && 'input--open',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <span className={'select-value'}>
            {selectedOption?.label ?? placeholder ?? ''}
          </span>
        </button>
        <span className={'select-chevron'} aria-hidden="true">
          <DownOutlined />
        </span>
        {name && <input type="hidden" name={name} value={currentValue} />}
        {isOpen && (
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            className={'select-menu'}
          >
            {options.map((option, index) => (
              <li
                key={option.value}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === selectedIndex}
                aria-disabled={option.disabled}
                className={[
                  'select-option',
                  index === selectedIndex && 'select-option--selected',
                  index === activeIndex && 'select-option--active',
                  option.disabled && 'select-option--disabled',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onMouseEnter={() => !option.disabled && setActiveIndex(index)}
                // Keeps the focus on the button, so the list does not blur.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(index)}
              >
                <span>{option.label}</span>
                {index === selectedIndex && (
                  <CheckOutlined aria-hidden="true" />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <InputMessage
        type={error ? 'error' : 'info'}
        message={error || message}
        id={messageId}
      />
    </div>
  );
}
