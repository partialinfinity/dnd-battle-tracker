import { useState } from 'react';
import isHotkey from 'is-hotkey';
import Input, { type InputProps } from '../../../form/Input';

/** The value submitted: a number from an integer input, else the text. */
type SubmittedValue = number | string;

type CreatureToolbarInputProps = Omit<
  InputProps,
  'value' | 'handleChange' | 'submitHandler' | 'formHandler'
> & {
  enabled?: boolean;
  leftSubmit?: (value: SubmittedValue) => void;
  rightSubmit?: (value: SubmittedValue) => void;
  leftHotkey?: string;
  rightHotkey?: string;
};

export default function CreatureToolbarInput({
  integer = false,
  // Input has no enabled prop: its controls say which submits are enabled.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  enabled = true,
  customClasses = '',
  leftSubmit,
  rightSubmit,
  leftHotkey,
  rightHotkey,
  ...inputProps
}: CreatureToolbarInputProps) {
  const props = {
    ...inputProps,
    integer,
    customClasses,
  };
  const [value, setValue] = useState('');

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setValue(event.target.value);
  };

  const resetForm = () => {
    setValue('');
  };

  const submitHandler = (isLeftSubmit: boolean) => {
    if (value) {
      resetForm();
      const submittedValue = integer ? parseInt(value, 10) : value;
      const func = isLeftSubmit ? leftSubmit : rightSubmit;
      func?.(submittedValue);
    }
  };

  const formHandler = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const isLeftHotkey = leftHotkey && isHotkey(leftHotkey, event);
    const isRightHotkey = rightHotkey && isHotkey(rightHotkey, event);
    const isEnter = isHotkey('enter', event);

    if (isLeftHotkey) {
      event.preventDefault();
      submitHandler(true);
    } else if (isRightHotkey || isEnter) {
      event.preventDefault();
      submitHandler(false);
    }
  };

  return (
    <Input
      {...props}
      value={value}
      handleChange={handleChange}
      submitHandler={submitHandler}
      formHandler={formHandler}
    />
  );
}
