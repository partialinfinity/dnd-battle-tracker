import CreatureToolbarInput from './CreatureToolbarInput';
import { Check } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import type { CreatureManagement } from '../../../app/creatureManagement';

export default function TemporaryHitPointsTool({
  name,
  id,
  healthPoints,
  addTemporaryHealthToCreature,
}: {
  name: string;
  id: number;
  healthPoints?: number | null;
} & Pick<CreatureManagement, 'addTemporaryHealthToCreature'>) {
  return (
    <CreatureToolbarInput
      integer
      name="creature-toolbar-temphp"
      min={1}
      ariaLabel={`add/edit temp hp ${name}`}
      label="Temp HP"
      rightSubmit={(hitPoints) => addTemporaryHealthToCreature(id, hitPoints as number)}
      rightControls={{
        rightEnabled: healthPoints !== null,
        rightTitle: 'Add/Edit Temp HP',
        RightSubmitIcon: <Check {...iconProps} />,
      }}
      inputId={`temp-hp-${id}`}
    />
  );
}
