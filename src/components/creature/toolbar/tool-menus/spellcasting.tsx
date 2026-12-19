import type { ToolMenuProps } from '../toolbar';
import SpellcastingTool from '../tools/spellcasting/SpellcastingTool';

export function SpellcastingToolMenu({ creature, creatureManagement, toolMenuId }: ToolMenuProps) {
  const { id, name, totalSpellSlots, spellsAndAbilities } = creature;

  const { addTotalSpellSlots, addSpell, setUsesPerDay } = creatureManagement;
  return (
    <div className="creature-toolbar--entrance">
      <SpellcastingTool
        creatureId={id}
        creatureName={name}
        toolMenuId={toolMenuId}
        totalSpellSlots={totalSpellSlots}
        addTotalSpellSlots={addTotalSpellSlots}
        addSpell={addSpell}
        setUsesPerDay={setUsesPerDay}
        spellsAndAbilities={spellsAndAbilities}
      />
    </div>
  );
}
