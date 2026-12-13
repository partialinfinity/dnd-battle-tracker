import CreatureToolbarInput from './CreatureToolbarInput';
import { Check } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import type { CreatureManagement } from '../../../app/creatureManagement';

export default function InitiativeTool({
  active,
  name,
  id,
  addInitiativeToCreature,
}: {
  active: boolean;
  name: string;
  id: number;
} & Pick<CreatureManagement, 'addInitiativeToCreature'>) {
  return (
    <CreatureToolbarInput
      customClasses="creature-toolbar--last"
      integer
      ariaLabel={`add initiative to ${name}`}
      label="Initiative"
      rightSubmit={(initiativeInput) => addInitiativeToCreature(id, initiativeInput as number)}
      rightControls={{
        rightTitle: 'Add Initiative',
        rightEnabled: !active,
        RightSubmitIcon: <Check {...iconProps} />,
      }}
      inputId={`initiative-${id}`}
    />
  );
}
