import { Lock, LockOpen } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import type { Creature } from '../../../../domain/types';
import type { CreatureManagement } from '../../../app/creatureManagement';

function CreatureLocker({
  creature,
  lockCreature,
  unlockCreature,
}: { creature: Creature } & Pick<CreatureManagement, 'lockCreature' | 'unlockCreature'>) {
  const { locked, name, id } = creature;
  const text = locked ? 'Unlock' : 'Lock';
  const buttonAriaLabel = locked ? `Unlock ${name}` : `Lock ${name}`;
  const ariaPressed = locked ? 'true' : 'false';
  const toolbarClass = 'creature-toolbar';
  const buttonClass = `${toolbarClass}-button`;
  const textButtonClass = `${buttonClass} ${buttonClass}__text`;
  const mediumButtonClass = `${buttonClass}__medium`;

  return (
    <button
      aria-label={buttonAriaLabel}
      className={`${textButtonClass} ${mediumButtonClass}`}
      onClick={() => (locked ? unlockCreature(id) : lockCreature(id))}
      type="button"
      aria-pressed={ariaPressed}
    >
      {locked ? <Lock {...iconProps} /> : <LockOpen {...iconProps} />}
      {text}
    </button>
  );
}

export default CreatureLocker;
