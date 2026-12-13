import type { ToolButtonProps, ToolMenuProps } from '../toolbar';
import StatBlockLink from '../tools/StatBlockLink';
import MonsterSearcher from '../tools/MonsterSearcher';
import CreatureLocker from '../tools/CreatureLocker';
import CreatureSharer from '../tools/CreatureSharer';
import CreatureHitPointsSharer from '../tools/CreatureHitPointsSharer';
import CreatureRemover from '../tools/CreatureRemover';
import { Ellipsis } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';

export function CreatureMenuToolMenu({ creature, creatureManagement, active }: ToolMenuProps) {
  const { statBlock, name, selected } = creature;
  const {
    lockCreature,
    unlockCreature,
    shareCreature,
    unshareCreature,
    shareCreatureHitPoints,
    unshareCreatureHitPoints,
    removeCreature,
  } = creatureManagement;

  return (
    <div className="creature-toolbar--grid creature-toolbar--grid__buttons-only creature-toolbar--entrance">
      {!statBlock && <MonsterSearcher search={name} />}
      {statBlock && <StatBlockLink url={statBlock} />}
      <CreatureLocker
        creature={creature}
        lockCreature={lockCreature}
        unlockCreature={unlockCreature}
      />
      <CreatureSharer
        creature={creature}
        shareCreature={shareCreature}
        unshareCreature={unshareCreature}
        active={active}
      />
      <CreatureHitPointsSharer
        creature={creature}
        shareCreatureHitPoints={shareCreatureHitPoints}
        unshareCreatureHitPoints={unshareCreatureHitPoints}
      />
      <CreatureRemover
        creature={creature}
        removeCreature={removeCreature}
        disabled={active || selected}
      />
    </div>
  );
}

export function CreatureMenuButton({
  onFocus,
  onClick,
  tabIndex,
  buttonRef,
  toolMenuId,
  toolMenuExpanded,
  focused,
}: ToolButtonProps) {
  const toolbarClass = 'creature-toolbar';
  const buttonClass = `${toolbarClass}-button`;
  const textButtonClass = `${buttonClass} ${buttonClass}__text`;
  const iconButtonClass = `${buttonClass} ${buttonClass}__icon`;
  const mediumButtonClass = `${buttonClass}__medium`;
  const focusedButtonClass = focused ? `${buttonClass}__focused` : '';
  return (
    <button
      aria-label="Creature Menu"
      title="Creature Menu"
      className={`${textButtonClass} ${iconButtonClass} ${mediumButtonClass} ${focusedButtonClass}`}
      type="button"
      ref={buttonRef}
      onFocus={onFocus}
      onClick={onClick}
      tabIndex={tabIndex}
      aria-haspopup="true"
      aria-controls={toolMenuId}
      aria-expanded={toolMenuExpanded}
    >
      <Ellipsis {...iconProps} />
    </button>
  );
}
