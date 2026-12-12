import ShareIcon from '../../../icons/ShareIcon';
import type { Creature } from '../../../../domain/types';
import type { CreatureManagement } from '../../../app/creatureManagement';

function CreatureSharer({
  creature,
  shareCreature,
  unshareCreature,
  active,
}: { creature: Creature; active: boolean } & Pick<
  CreatureManagement,
  'shareCreature' | 'unshareCreature'
>) {
  const { shared, name, id } = creature;
  const disabled = active && shared;

  const text = shared ? 'Unshare' : 'Share';
  const buttonAriaLabel = shared ? `Unshare ${name}` : `Share ${name}`;
  const ariaPressed = shared ? 'true' : 'false';
  const ariaDisabled = disabled ? 'true' : 'false';
  const onClick = () => {
    if (disabled) return null;
    return shared ? unshareCreature(id) : shareCreature(id);
  };
  const toolbarClass = 'creature-toolbar';
  const buttonClass = `${toolbarClass}-button`;
  const textButtonClass = `${buttonClass} ${buttonClass}__text`;
  const mediumButtonClass = `${buttonClass}__medium`;

  return (
    <button
      aria-label={buttonAriaLabel}
      aria-pressed={ariaPressed}
      aria-disabled={ariaDisabled}
      className={`${textButtonClass} ${mediumButtonClass}`}
      onClick={onClick}
      type="button"
    >
      <ShareIcon enabled={shared} />
      {text}
    </button>
  );
}

export default CreatureSharer;
