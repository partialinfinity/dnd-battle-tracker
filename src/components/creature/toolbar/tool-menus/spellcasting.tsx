import type { ToolButtonProps, ToolMenuProps } from '../toolbar';
import { WandSparkles } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import SpellcastingTool from '../tools/spellcasting/SpellcastingTool';

export function SpellcastingToolMenu({ creature, creatureManagement, toolMenuId }: ToolMenuProps) {
  const { id, name, totalSpellSlots, usedSpellSlots, spells } = creature;

  const { addTotalSpellSlots, addUsedSpellSlots, addSpell, addSpellTotalUses, addSpellUses } =
    creatureManagement;
  return (
    <div className="creature-toolbar--entrance">
      <SpellcastingTool
        creatureId={id}
        creatureName={name}
        toolMenuId={toolMenuId}
        totalSpellSlots={totalSpellSlots}
        addTotalSpellSlots={addTotalSpellSlots}
        usedSpellSlots={usedSpellSlots}
        addUsedSpellSlots={addUsedSpellSlots}
        addSpell={addSpell}
        addSpellTotalUses={addSpellTotalUses}
        addSpellUses={addSpellUses}
        spells={spells}
      />
    </div>
  );
}

export function SpellcastingButton({
  creature,
  onFocus,
  onClick,
  tabIndex,
  buttonRef,
  focused,
  toolMenuExpanded,
  toolMenuId,
}: ToolButtonProps) {
  const { selected } = creature;
  const ariaDisabled = selected ? 'true' : 'false';
  const toolbarClass = 'creature-toolbar';
  const buttonClass = `${toolbarClass}-button`;
  const textButtonClass = `${buttonClass} ${buttonClass}__text`;
  const focusedButtonClass = focused ? `${buttonClass}__focused` : '';
  return (
    <button
      className={`${textButtonClass} ${focusedButtonClass}`}
      type="button"
      ref={buttonRef}
      onFocus={onFocus}
      onClick={() => !selected && onClick()}
      tabIndex={tabIndex}
      aria-haspopup="true"
      aria-controls={toolMenuId}
      aria-expanded={toolMenuExpanded}
      aria-disabled={ariaDisabled}
      id={`${toolMenuId}-spellcasting`}
    >
      <WandSparkles {...iconProps} />
      Spellcasting
    </button>
  );
}
