import CreatureToolbarInput from './CreatureToolbarInput';
import { Check } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import type { CreatureManagement } from '../../../app/creatureManagement';

export default function AcTool({
  name,
  id,
  addArmorClassToCreature,
}: { name: string; id: number } & Pick<CreatureManagement, 'addArmorClassToCreature'>) {
  return (
    <CreatureToolbarInput
      integer
      name="creature-toolbar-ac"
      min={1}
      ariaLabel={`add/edit AC ${name}`}
      label="Armor Class"
      rightSubmit={(ac) => addArmorClassToCreature(id, ac as number)}
      rightControls={{
        rightTitle: 'Add/Edit AC',
        RightSubmitIcon: <Check {...iconProps} />,
      }}
      inputId={`ac-${id}`}
    />
  );
}
