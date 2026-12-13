import CreatureToolbarInput from './CreatureToolbarInput';
import { Minus, Plus } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import { hotkeys } from '../../../../hotkeys/hotkeys';
import type { CreatureManagement } from '../../../app/creatureManagement';

export default function HealthPointsTool({
  name,
  id,
  healthPoints,
  maxHealthPoints,
  temporaryHealthPoints,
  damageCreature,
  healCreature,
  showIfNoHp = false,
}: {
  name: string;
  id: number;
  healthPoints?: number | null;
  maxHealthPoints?: number | null;
  temporaryHealthPoints?: number | null;
  showIfNoHp?: boolean;
} & Pick<CreatureManagement, 'damageCreature' | 'healCreature'>) {
  const enableHealthTool = showIfNoHp || (healthPoints !== undefined && healthPoints !== null);
  // Absent hit points compare as JavaScript always made them.
  const enableDamage = (healthPoints as number) > 0 || (temporaryHealthPoints as number) > 0;
  const enableHeal = (healthPoints as number) < (maxHealthPoints as number);

  return (
    enableHealthTool && (
      <CreatureToolbarInput
        integer
        min={1}
        enabled={enableDamage}
        ariaLabel={`damage or heal ${name}`}
        label="Damage/Heal"
        leftSubmit={(damage) => damageCreature(id, damage as number)}
        leftHotkey={hotkeys.damageCreature}
        leftControls={{
          leftTitle: 'Damage',
          leftEnabled: enableDamage,
          LeftSubmitIcon: <Minus {...iconProps} />,
        }}
        rightSubmit={(health) => healCreature(id, health as number)}
        rightHotkey={hotkeys.healCreature}
        rightControls={{
          rightTitle: 'Heal',
          rightEnabled: enableHeal,
          RightSubmitIcon: <Plus {...iconProps} />,
        }}
        inputId={`damage-${id}`}
      />
    )
  );
}
