import CreatureWrapper from '../creature/CreatureWrapper';
import TurnList from '../page/TurnList';
import ControlRibbon from './ControlRibbon';
import PlayerCard from './PlayerCard';
import type { ControllerMode } from './controllerMode';
import { pendingRecharges } from '../../state/RechargeManager';
import { getTurnKey, getTurnPositionsByOrder } from '../../state/turnPositions';
import type { DisplayedCreature, RechargePrompt } from '../../domain/types';

/** A Player Session's Creatures: a read-only card each, or the whole card of one they Control. */
export default function PlayerCreatures({
  creatures,
  activeCreatureId,
  round,
  secondsElapsed,
  controlled,
  controllerMode,
  rechargePrompts,
}: {
  creatures: DisplayedCreature[];
  activeCreatureId: number | null;
  round: number;
  secondsElapsed: number;
  /** The Creatures the Player Controls: each shows its full card. */
  controlled?: Set<number>;
  /** How those cards act. */
  controllerMode: ControllerMode;
  /** Their own Recharges asking for a roll this turn. */
  rechargePrompts?: RechargePrompt[];
}) {
  const turnKey = getTurnKey(round, activeCreatureId);
  const positions = getTurnPositionsByOrder(
    creatures.map(({ id }) => id),
    activeCreatureId,
  );

  return (
    <TurnList
      creatures={creatures}
      activeCreatureId={activeCreatureId}
      positions={positions}
      turnKey={turnKey}
    >
      {({ creature, index, active, position, banner }) => (
        <>
          {banner}
          {controlled?.has(creature.id) ? (
            <CreatureWrapper
              creature={creature}
              ribbon={
                <ControlRibbon
                  creature={creature}
                  pending={controllerMode.pending.get(creature.id)}
                  away={controllerMode.away}
                />
              }
              controller={controllerMode}
              // Their tools are always out, as on the Dungeon Master's current card.
              current
              selectedCreatures={false}
              first={index === 0}
              active={active}
              focused={false}
              round={round}
              turn={turnKey}
              secondsElapsed={secondsElapsed}
              recharges={pendingRecharges({ rechargePrompts }, creature)}
            />
          ) : (
            <PlayerCard
              creature={creature}
              active={active}
              next={position === 'next'}
              first={index === 0}
            />
          )}
        </>
      )}
    </TurnList>
  );
}
