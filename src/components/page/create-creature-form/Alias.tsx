import { Drama } from 'lucide-react';
import Input, { type InputProps } from '../../form/Input';
import { MAX_CREATURE_NAME_LENGTH } from '../../../domain/limits';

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
      label={
        <>
          <Drama size={14} aria-hidden="true" /> Alias{' '}
          <small>(what Players see, numbered with Qty)</small>
        </>
      }
      placeholder="Mysterious glowing shape"
      customClasses="create-creature-form--field create-creature-form--field__alias"
      name="alias"
      value={alias}
      spellCheck={false}
      maxLength={MAX_CREATURE_NAME_LENGTH}
      handleChange={handleChange}
      inputId="create-creature-form-alias"
    />
  );
}
