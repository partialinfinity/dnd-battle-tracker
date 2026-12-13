import Input, { type InputProps } from '../../form/Input';

/** What Players see in place of the name, numbered with the Quantity. */
export default function Alias({
  alias,
  handleChange,
}: {
  alias: string;
  handleChange: InputProps['handleChange'];
}) {
  return (
    <Input
      ariaLabel="create creature form. Alias (optional), what Players see, numbered with Qty"
      label="Alias (optional)"
      customClasses="create-creature-form--item__text"
      name="alias"
      value={alias}
      spellCheck={false}
      handleChange={handleChange}
      inputId="create-creature-form-alias"
    />
  );
}
