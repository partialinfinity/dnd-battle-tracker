import React, { useImperativeHandle, type ComponentType, type ForwardedRef } from 'react';
import roll, { validateDiceNotation } from '../../domain/dice';
import type { DiceRoll } from '../../domain/types';

/** What a Rollable field's ref gives: a roll of the field's dice notation. */
export type RollableHandle = { roll: () => DiceRoll };

/** The props a Rollable passes to the field it renders. */
type RollableFieldProps = {
  value?: string | number;
  customClasses?: string;
  spellCheck?: boolean;
  integer?: boolean;
  required?: boolean;
  validate?: (value: string | number | undefined) => unknown;
};

type RollableProps<FieldProps extends RollableFieldProps> = {
  value: string | number;
  Component: ComponentType<FieldProps>;
  customClasses?: string;
  min?: number | string;
  max?: number | string;
  required?: boolean;
} & Omit<FieldProps, keyof RollableFieldProps>;

function Rollable<FieldProps extends RollableFieldProps>(
  { value, Component, customClasses, min, max, required, ...props }: RollableProps<FieldProps>,
  forwardedRef: ForwardedRef<RollableHandle>,
) {
  useImperativeHandle(
    forwardedRef,
    () => ({
      roll: () => roll(value),
    }),
    [value],
  );

  const validate = (valueToValidate: string | number | undefined) => {
    if (valueToValidate === '' && !required) return true;
    const intValue = parseInt(valueToValidate as string, 10);
    const minValid = min ? intValue >= Number(min) : true;
    const maxValid = max ? intValue <= Number(max) : true;
    return minValid && maxValid && validateDiceNotation(valueToValidate as string);
  };

  const fieldProps = {
    value,
    customClasses: `input--number ${customClasses}`,
    spellCheck: false,
    integer: false,
    required,
    validate,
    ...props,
  } as unknown as FieldProps;

  return <Component {...fieldProps} />;
}

export default React.forwardRef(Rollable) as <FieldProps extends RollableFieldProps>(
  props: RollableProps<FieldProps> & { ref?: React.Ref<RollableHandle> },
) => React.ReactElement;
