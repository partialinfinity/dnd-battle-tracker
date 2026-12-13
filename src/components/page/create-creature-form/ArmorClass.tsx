import Input, { type InputProps } from '../../form/Input';

export default function ArmorClass({
  ac,
  handleChange,
  error,
}: {
  ac: string | number;
  handleChange: InputProps['handleChange'];
  error: string;
}) {
  return (
    <Input
      ariaLabel="create creature form. AC (optional)"
      label="AC"
      placeholder="12"
      customClasses="create-creature-form--field create-creature-form--field__small"
      error={error}
      name="armorClass"
      integer
      min="1"
      value={ac}
      handleChange={handleChange}
      inputId="create-creature-form-ac"
    />
  );
}
