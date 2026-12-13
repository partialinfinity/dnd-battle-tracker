import D20Icon from '../glyphs/D20Icon';
import { formatCreatureCount } from '../../display/creatureCount';

// Above the list in round 0: how many Creatures have initiative, and a button
// that rolls the rest.
export default function InitiativeStrip({
  set,
  total,
  rollable,
  onRollRest,
}: {
  set: number;
  total: number;
  rollable: number;
  onRollRest: () => void;
}) {
  const nothingToRoll = rollable === 0;
  return (
    <div className="initiative-strip" role="group" aria-label="Initiative">
      <p className="initiative-strip--count">
        <strong>Initiative</strong> · {set} of {total} set
      </p>
      <p className="initiative-strip--hint">
        Type a number or dice. Enter or Tab moves to the next one missing.
      </p>
      <button
        type="button"
        className="initiative-strip--roll"
        aria-disabled={nothingToRoll}
        title={
          nothingToRoll
            ? 'Only Creatures added from a monster have a modifier to roll with'
            : `Roll initiative for ${formatCreatureCount(rollable)}`
        }
        onClick={() => {
          if (!nothingToRoll) onRollRest();
        }}
      >
        <D20Icon size={20} />
        Roll the rest
      </button>
    </div>
  );
}
