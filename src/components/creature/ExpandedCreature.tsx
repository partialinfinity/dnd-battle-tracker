import CreatureNoteList from './CreatureNoteList';
import CreatureStatus from './CreatureStatus';
import Spellcasting from './Spellcasting';
import RollResult from '../dice/RollResult';
import type { DisplayedCreature } from '../../domain/types';

/**
 * What an expanded card (and the Active Creature's) shows under its HP bar:
 * the Creature's status, its initiative with the roll and tie breaker, its conditions with how long
 * they've lasted, its notes and its spellcasting. HP, AC and Init are on the
 * card already.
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
  const {
    initiative,
    initiativeRoll,
    initiativeTieBreaker,
    id,
    conditions,
    notes,
    shared,
    totalSpellSlots,
    usedSpellSlots,
    spells,
  } = creature;
  const showInitiative = initiative !== undefined && initiative !== null;

  return (
    <div className="expanded-creature">
      <CreatureStatus creature={creature} shared={shared} />
      {showInitiative && (
        <div className="expanded-creature--stat">
          <b>Initiative</b> {initiative}
          <RollResult roll={initiativeRoll} />
          {initiativeTieBreaker && <> (Tie {initiativeTieBreaker})</>}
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
      <Spellcasting
        totalSpellSlots={totalSpellSlots}
        usedSpellSlots={usedSpellSlots}
        spells={spells}
        id={id}
      />
    </div>
  );
}
