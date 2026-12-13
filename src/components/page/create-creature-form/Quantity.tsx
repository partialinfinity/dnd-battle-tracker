import Input, { type InputProps } from '../../form/Input';
import Rollable, { type RollableHandle } from '../../form/Rollable';

export default function Quantity({
  quantity,
  handleChange,
  error,
  inputRef,
}: {
  quantity: string | number;
  handleChange: InputProps['handleChange'];
  error: string;
  inputRef: React.Ref<RollableHandle>;
}) {
  return (
    <Rollable
      Component={Input}
      ref={inputRef}
      customClasses="create-creature-form--field create-creature-form--field__small create-creature-form--field__quantity"
      required
      min="1"
      max="50"
      error={error}
      value={quantity}
      ariaLabel="create creature form. Qty, quantity (required)"
      label="Qty"
      decoration="×"
      name="quantity"
      handleChange={handleChange}
      inputId="create-creature-form-quantity"
    />
  );
}
