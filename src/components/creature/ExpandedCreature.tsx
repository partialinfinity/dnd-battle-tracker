import CreatureNoteList from './CreatureNoteList';
import CreatureStatus from './CreatureStatus';
import RollResult from '../dice/RollResult';
import type { DisplayedCreature } from '../../domain/types';

/**
 * What an expanded card (and the Active Creature's) shows under its HP bar:
 * the Creature's status, its initiative with the roll, its conditions with how long
 * they've lasted and its notes. HP, AC, Init and spellcasting are on the card
 * already.
 */
export default function ExpandedCreature({
  creature,
  round,
  secondsElapsed,
}: {
  creature: DisplayedCreature;
  round: number;
  secondsElapsed: number;
}) {
  const { initiative, initiativeRoll, id, conditions, notes, shownToPlayers } = creature;
  const showInitiative = initiative !== undefined && initiative !== null;

  return (
    <div className="expanded-creature">
      <CreatureStatus creature={creature} shownToPlayers={shownToPlayers} />
      {showInitiative && (
        <div className="expanded-creature--stat">
          <b>Initiative</b> {initiative}
          <RollResult roll={initiativeRoll} />
        </div>
      )}
      <CreatureNoteList
        creatureId={id}
        label="Conditions"
        noteList={conditions}
        round={round}
        secondsElapsed={secondsElapsed}
        isConditionList
      />
      <CreatureNoteList
        creatureId={id}
        label="Notes"
        noteList={notes}
        round={round}
        secondsElapsed={secondsElapsed}
      />
    </div>
  );
}
