import CreatureToolbarInput from './CreatureToolbarInput';
import { Check } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import type { CreatureManagement } from '../../../app/creatureManagement';

export default function MaxHitPointsTool({
  name,
  id,
  addHitPointsToCreature,
}: { name: string; id: number } & Pick<CreatureManagement, 'addHitPointsToCreature'>) {
  return (
    <CreatureToolbarInput
      integer
      name="creature-toolbar-maxhp"
      min={1}
      ariaLabel={`add/edit max hp ${name}`}
      label="Max HP"
      rightSubmit={(hitPoints) => addHitPointsToCreature(id, hitPoints as number)}
      rightControls={{
        rightTitle: 'Add/Edit Max HP',
        RightSubmitIcon: <Check {...iconProps} />,
      }}
      inputId={`max-hp-${id}`}
    />
  );
}
