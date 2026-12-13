import type { ToolMenuProps } from '../toolbar';
import SpellcastingTool from '../tools/spellcasting/SpellcastingTool';

export function SpellcastingToolMenu({ creature, creatureManagement, toolMenuId }: ToolMenuProps) {
  const { id, name, totalSpellSlots, spells } = creature;

  const { addTotalSpellSlots, addSpell, addSpellTotalUses } = creatureManagement;
  return (
    <div className="creature-toolbar--entrance">
      <SpellcastingTool
        creatureId={id}
        creatureName={name}
        toolMenuId={toolMenuId}
        totalSpellSlots={totalSpellSlots}
        addTotalSpellSlots={addTotalSpellSlots}
        addSpell={addSpell}
        addSpellTotalUses={addSpellTotalUses}
        spells={spells}
      />
    </div>
  );
}
