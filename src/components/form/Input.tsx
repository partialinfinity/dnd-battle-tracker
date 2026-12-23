import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useRef,
  type ReactNode,
  type Ref,
} from 'react';

/** A submit button on one side of an Input. */
export type LeftControls = {
  leftEnabled?: boolean;
  LeftSubmitIcon?: ReactNode;
  leftTitle?: string;
};

export type RightControls = {
  rightEnabled?: boolean;
  RightSubmitIcon?: ReactNode;
  RightControl?: ReactNode;
  rightTitle?: string;
};

/** A tooltip and keyboard shortcut for the field itself. */
export type InputHint = { title: string; 'aria-keyshortcuts': string };

export type InputProps = {
  hint?: InputHint;
  integer?: boolean;
  spinner?: boolean;
  /** The validation message, shown when the value is invalid. */
  error?: string;
  required?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  leftControls?: LeftControls;
  rightControls?: RightControls;
  customClasses?: string;
  ariaLabel?: string;
  ariaAutoComplete?: 'none' | 'inline' | 'list' | 'both';
  ariaExpanded?: boolean;
  ariaControls?: string;
  ariaActiveDescendant?: string;
  role?: string;
  label?: ReactNode;
  name?: string;
  min?: string | number;
  max?: string | number;
  value?: string | number;
  /** Called with true for the left button, false for the right. */
  submitHandler?: (leftSubmit: boolean) => void;
  handleChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  formHandler?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  inputId: string;
  placeholder?: string;
  /** A small icon inside the field, before the text. */
  decoration?: ReactNode;
  onClick?: () => void;
  onBlur?: (event: React.FocusEvent<HTMLInputElement>) => void;
  spellCheck?: boolean;
  /** The most characters it takes. */
  maxLength?: number;
  disabled?: boolean;
  validate?: (value: string | number | undefined) => unknown;
};

function isInputDisabled(
  disabled: boolean | undefined,
  leftEnabled: boolean | undefined,
  rightEnabled: boolean | undefined,
) {
  if (disabled) return true;

  if (leftEnabled !== undefined && rightEnabled !== undefined) {
    return leftEnabled === false && rightEnabled === false;
  }

  return leftEnabled === false || rightEnabled === false;
}

function Input({
  integer,
  spinner,
  error,
  required,
  inputRef,
  leftControls = {},
  rightControls = {},
  customClasses,
  ariaLabel,
  ariaAutoComplete,
  ariaExpanded,
  ariaControls,
  ariaActiveDescendant,
  role,
  label,
  name,
  min,
  max,
  value,
  submitHandler,
  handleChange,
  formHandler,
  inputId,
  placeholder,
  decoration,
  onClick,
  onBlur,
  spellCheck = true,
  maxLength,
  disabled,
  validate,
  hint,
}: InputProps) {
  const { leftEnabled, LeftSubmitIcon, leftTitle } = leftControls;
  const { rightEnabled, RightSubmitIcon, RightControl, rightTitle } = rightControls;

  const type = integer ? 'number' : 'text';
  const numberModifier = integer ? 'input--number' : '';

  const leftDisabled = leftEnabled === false;
  const rightDisabled = rightEnabled === false;
  const inputDisabled = isInputDisabled(disabled, leftEnabled, rightEnabled);

  const buttonClass = 'input--submit';
  const leftButtonClasses = leftDisabled
    ? `${buttonClass} ${buttonClass}__left ${buttonClass}__disabled`
    : `${buttonClass} ${buttonClass}__left`;
  const rightButtonClasses = rightDisabled
    ? `${buttonClass} ${buttonClass}__right ${buttonClass}__disabled`
    : `${buttonClass} ${buttonClass}__right`;

  const inputClassDisabled = inputDisabled ? 'input__disabled' : '';
  const inputSpinnerClass = spinner ? '' : 'input__no-spinner';
  const inputClassRightModifier = RightSubmitIcon || RightControl ? 'input__button-right' : '';
  const inputClassLeftModifier = LeftSubmitIcon ? 'input__button-left' : '';
  const inputClassLeftDisabled = leftDisabled ? 'input__button-left-disabled' : '';
  const inputClassRightDisabled = rightDisabled ? 'input__button-right-disabled' : '';
  const inputClassDecorated = decoration ? 'input__decorated' : '';
  const inputClasses = `input ${inputClassDecorated} ${inputClassDisabled} ${inputClassLeftModifier} ${inputClassLeftDisabled} ${inputClassRightModifier} ${inputClassRightDisabled} ${inputSpinnerClass}`;

  const leftSubmit = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    submitHandler?.(true);
  };

  const rightSubmit = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    submitHandler?.(false);
  };

  const fieldRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(inputRef, () => fieldRef.current!, []);

  // Validity follows the value; the latest error text and validator are used.
  const updateValidity = useEffectEvent((currentValue: string | number | undefined) => {
    const valid = !validate || validate(currentValue);
    fieldRef.current?.setCustomValidity(valid ? '' : (error ?? ''));
  });
  useEffect(() => {
    updateValidity(value);
  }, [value]);

  return (
    <div className={`input--form ${numberModifier} ${customClasses}`}>
      <label aria-label={ariaLabel} htmlFor={inputId}>
        <div className="form--label">{label}</div>
      </label>
      <div className="input-wrapper">
        {LeftSubmitIcon && (
          <button
            aria-disabled={leftDisabled}
            type="button"
            className={leftButtonClasses}
            title={leftTitle}
            aria-label={leftTitle}
            onClick={leftSubmit}
          >
            {LeftSubmitIcon}
          </button>
        )}
        {decoration && (
          <span className="input--decoration" aria-hidden="true">
            {decoration}
          </span>
        )}
        <input
          {...hint}
          id={inputId}
          placeholder={placeholder}
          required={required}
          className={inputClasses}
          ref={fieldRef}
          onInvalid={(e) => e.currentTarget.setCustomValidity(error ?? '')}
          name={name}
          type={type}
          min={min}
          max={max}
          value={value}
          onChange={handleChange}
          onKeyDown={formHandler}
          disabled={inputDisabled}
          onClick={onClick}
          onBlur={onBlur}
          aria-autocomplete={ariaAutoComplete}
          aria-expanded={ariaExpanded}
          aria-controls={ariaControls}
          aria-activedescendant={ariaActiveDescendant}
          role={role}
          autoComplete="off"
          spellCheck={spellCheck}
          maxLength={maxLength}
          aria-disabled={inputDisabled}
        />
        {RightControl && (
          <div
            className={`button ${rightButtonClasses}`}
            style={{ display: 'flex', justifyContent: 'center' }}
          >
            {RightControl}
          </div>
        )}
        {!RightControl && RightSubmitIcon && (
          <button
            aria-disabled={rightDisabled}
            type="button"
            className={rightButtonClasses}
            title={rightTitle}
            aria-label={rightTitle}
            onClick={rightSubmit}
          >
            {RightSubmitIcon}
          </button>
        )}
      </div>
    </div>
  );
}

export default Input;
