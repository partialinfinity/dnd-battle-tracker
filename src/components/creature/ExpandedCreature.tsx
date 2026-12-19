import CreatureNoteList from './CreatureNoteList';
import CreatureStatus from './CreatureStatus';
import type { DisplayedCreature } from '../../domain/types';

/**
 * What an expanded card (and the Active Creature's) shows under its HP bar:
 * the Creature's status, its conditions with how long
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
  const { id, conditions, notes, shownToPlayers } = creature;

  return (
    <div className="expanded-creature">
      <CreatureStatus creature={creature} shownToPlayers={shownToPlayers} />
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
