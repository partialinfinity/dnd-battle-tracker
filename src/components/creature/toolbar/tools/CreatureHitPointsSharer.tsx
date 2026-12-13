import { Eye, EyeOff } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import type { Creature } from '../../../../domain/types';
import type { CreatureManagement } from '../../../app/creatureManagement';

function CreatureHitPointsSharer({
  creature,
  shareCreatureHitPoints,
  unshareCreatureHitPoints,
}: { creature: Creature } & Pick<
  CreatureManagement,
  'shareCreatureHitPoints' | 'unshareCreatureHitPoints'
>) {
  const { hitPointsShared, name, id } = creature;
  const text = hitPointsShared ? 'HP shown to Players' : 'HP hidden from Players';
  const buttonAriaLabel = `${name} HP ${hitPointsShared ? 'shown to' : 'hidden from'} Players`;
  const ariaPressed = hitPointsShared ? 'true' : 'false';
  const toolbarClass = 'creature-toolbar';
  const buttonClass = `${toolbarClass}-button`;
  const textButtonClass = `${buttonClass} ${buttonClass}__text`;
  const onClick = () => {
    if (hitPointsShared) unshareCreatureHitPoints(id);
    else shareCreatureHitPoints(id);
  };

  return (
    <button
      aria-label={buttonAriaLabel}
      aria-pressed={ariaPressed}
      className={textButtonClass}
      onClick={onClick}
      type="button"
    >
      {hitPointsShared ? <Eye {...iconProps} /> : <EyeOff {...iconProps} />}
      {text}
    </button>
  );
}

export default CreatureHitPointsSharer;
