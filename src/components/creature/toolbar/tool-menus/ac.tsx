import type { ToolButtonProps, ToolMenuProps } from '../toolbar';
import { Shield } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import AcTool from '../tools/AcTool';

export function AcToolMenu({ creature, creatureManagement }: ToolMenuProps) {
  const { id, name } = creature;
  const { addArmorClassToCreature } = creatureManagement;
  return (
    <div className="creature-toolbar--grid creature-toolbar--entrance">
      <AcTool name={name} id={id} addArmorClassToCreature={addArmorClassToCreature} />
    </div>
  );
}

export function AcButton({
  creature,
  onFocus,
  onClick,
  tabIndex,
  buttonRef,
  focused,
  toolMenuId,
  toolMenuExpanded,
}: ToolButtonProps) {
  const { selected } = creature;
  const ariaDisabled = selected ? 'true' : 'false';
  const toolbarClass = 'creature-toolbar';
  const buttonClass = `${toolbarClass}-button`;
  const textButtonClass = `${buttonClass} ${buttonClass}__text`;
  const smallButtonClass = `${buttonClass}__small`;
  const focusedButtonClass = focused ? `${buttonClass}__focused` : '';
  return (
    <button
      className={`${textButtonClass} ${smallButtonClass} ${focusedButtonClass}`}
      type="button"
      ref={buttonRef}
      onFocus={onFocus}
      onClick={() => !selected && onClick()}
      tabIndex={tabIndex}
      aria-haspopup="true"
      aria-controls={toolMenuId}
      aria-expanded={toolMenuExpanded}
      aria-disabled={ariaDisabled}
    >
      <Shield {...iconProps} />
      AC
    </button>
  );
}
