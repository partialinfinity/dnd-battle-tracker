import Input, { type InputProps } from '../../form/Input';
import Rollable, { type RollableHandle } from '../../form/Rollable';

export default function Initiative({
  initiative,
  error,
  handleChange,
  inputRef,
}: {
  initiative: string | number;
  error: string;
  handleChange: InputProps['handleChange'];
  inputRef: React.Ref<RollableHandle>;
}) {
  return (
    <Rollable
      Component={Input}
      value={initiative}
      error={error}
      customClasses="create-creature-form--field create-creature-form--field__dice"
      ariaLabel="create creature form. Initiative (optional)"
      label="Init"
      placeholder="1d20+2"
      name="initiative"
      handleChange={handleChange}
      inputId="create-creature-form-initiative"
      ref={inputRef}
    />
  );
}
