import { Eye, EyeOff } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import type { Creature } from '../../../../domain/types';
import type { CreatureManagement } from '../../../app/creatureManagement';

function ShowHitPointsTool({
  creature,
  showCreatureHitPoints,
  hideCreatureHitPoints,
}: { creature: Creature } & Pick<
  CreatureManagement,
  'showCreatureHitPoints' | 'hideCreatureHitPoints'
>) {
  const { hitPointsShownToPlayers, name, id } = creature;
  const text = hitPointsShownToPlayers ? 'HP shown to Players' : 'HP hidden from Players';
  const buttonAriaLabel = `${name} HP ${hitPointsShownToPlayers ? 'shown to' : 'hidden from'} Players`;
  const ariaPressed = hitPointsShownToPlayers ? 'true' : 'false';
  const toolbarClass = 'creature-toolbar';
  const buttonClass = `${toolbarClass}-button`;
  const textButtonClass = `${buttonClass} ${buttonClass}__text`;
  const onClick = () => {
    if (hitPointsShownToPlayers) hideCreatureHitPoints(id);
    else showCreatureHitPoints(id);
  };

  return (
    <button
      aria-label={buttonAriaLabel}
      aria-pressed={ariaPressed}
      className={textButtonClass}
      onClick={onClick}
      type="button"
    >
      {hitPointsShownToPlayers ? <Eye {...iconProps} /> : <EyeOff {...iconProps} />}
      {text}
    </button>
  );
}

export default ShowHitPointsTool;
