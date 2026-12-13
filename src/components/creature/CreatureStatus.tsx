import { isCreatureStable } from '../../state/CreatureManager';
import type { DisplayedCreature } from '../../domain/types';

export default function CreatureStatus({
  creature,
  shownToPlayers,
}: {
  creature: DisplayedCreature;
  shownToPlayers: boolean;
}) {
  const { alive } = creature;
  const stable = isCreatureStable(creature);
  const dyingMessage = alive ? [] : ['Dying/dead'];
  const stableMessage = stable ? ['Stable'] : [];
  const hiddenMessage = shownToPlayers ? [] : ['Hidden from Players'];
  const messages = dyingMessage.concat(stableMessage, hiddenMessage);
  const renderStatus = messages.length > 0;

  return (
    renderStatus && (
      <div className="expanded-creature--status">
        <em>{messages.join(', ')}</em>
      </div>
    )
  );
}
