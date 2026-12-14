import { useState } from 'react';
import { Check, PenLine } from 'lucide-react';
import { iconProps } from '../glyphs/iconProps';
import Input from '../form/Input';
import { MAX_CREATURE_NAME_LENGTH } from '../../state/CreatureManager';
import type { Creature } from '../../domain/types';
import type { ControllerMode } from './controllerMode';

/**
 * More (⋯) on a Controller's own card: the name, unless the Dungeon Master
 * gave it an Alias. Nothing Battle-wide: no Alias, Lock, Shown to Players or
 * Remove (ADR 0004).
 */
export default function ControllerMoreMenu({
  creature,
  controller,
}: {
  creature: Creature;
  controller: ControllerMode;
}) {
  const { id, name } = creature;
  const aliased = 'aliased' in creature && !!creature.aliased;
  const [value, setValue] = useState(name);
  const tooLong = value.trim().length > MAX_CREATURE_NAME_LENGTH;

  const submit = () => {
    const next = value.trim();
    if (!next || tooLong || next === name) return;
    controller.send({ op: 'setName', creatureId: id, name: next });
  };

  return (
    <div className="creature-toolbar--grid creature-toolbar--entrance">
      {aliased ? (
        <p className="creature-tool-menu--hint">
          The Dungeon Master named it: you can&apos;t rename it.
        </p>
      ) : (
        <Input
          name="creature-toolbar-name"
          inputId={`name-${id}`}
          label={
            <>
              <PenLine size={14} aria-hidden="true" /> Name
            </>
          }
          ariaLabel={`Name for ${name}`}
          value={value}
          spellCheck={false}
          error={tooLong ? `At most ${MAX_CREATURE_NAME_LENGTH} characters` : undefined}
          handleChange={(event) => setValue(event.target.value)}
          formHandler={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              submit();
            }
          }}
          submitHandler={submit}
          rightControls={{ rightTitle: 'Rename', RightSubmitIcon: <Check {...iconProps} /> }}
        />
      )}
    </div>
  );
}
