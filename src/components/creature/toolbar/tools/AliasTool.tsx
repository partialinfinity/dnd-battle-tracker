import { useState } from 'react';
import { Check, Drama, X } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import Input from '../../../form/Input';
import type { CreatureManagement } from '../../../app/creatureManagement';

/** Sets, changes or clears the Alias: the name Players see in place of the name. */
export default function AliasTool({
  id,
  name,
  alias,
  setAlias,
}: {
  id: number;
  name: string;
  alias?: string | null;
} & Pick<CreatureManagement, 'setAlias'>) {
  const [value, setValue] = useState(alias ?? '');

  const submit = (clear: boolean) => {
    const next = clear ? '' : value;
    if (clear) setValue('');
    setAlias(id, next);
  };

  return (
    <Input
      name="creature-toolbar-alias"
      inputId={`alias-${id}`}
      label={
        <>
          <Drama size={14} aria-hidden="true" /> Alias
        </>
      }
      ariaLabel={`Alias for ${name}, what Players see`}
      value={value}
      spellCheck={false}
      handleChange={(event) => setValue(event.target.value)}
      formHandler={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          submit(false);
        }
      }}
      submitHandler={submit}
      leftControls={alias ? { leftTitle: 'Clear alias', LeftSubmitIcon: <X {...iconProps} /> } : {}}
      rightControls={{ rightTitle: 'Set alias', RightSubmitIcon: <Check {...iconProps} /> }}
    />
  );
}
