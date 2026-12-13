import { maxSpellSlots, maxSpellsPerDay } from '../../../../../domain/spellcasting';
import Stepper from './Stepper';
import SpellAdder from './SpellAdder';
import type { SpellLevel, Spells, SpellSlots } from '../../../../../domain/types';
import type { CreatureManagement } from '../../../../app/creatureManagement';

const LEVELS = Object.keys(maxSpellSlots) as SpellLevel[];

/**
 * The Spellcasting menu: how many slots of each level, and how many times a
 * day each spell can be cast. Using them is the pips on the card.
 */
export default function SpellcastingTool({
  creatureId,
  creatureName,
  toolMenuId,
  totalSpellSlots,
  addTotalSpellSlots,
  addSpell,
  addSpellTotalUses,
  spells = {},
}: {
  creatureId: number;
  creatureName: string;
  toolMenuId: string;
  totalSpellSlots?: SpellSlots | null;
  spells?: Spells;
} & Pick<CreatureManagement, 'addTotalSpellSlots' | 'addSpell' | 'addSpellTotalUses'>) {
  const slotsId = `${toolMenuId}-spell-slots`;
  const spellsId = `${toolMenuId}-spells-per-day`;
  return (
    <div className="spellcasting-tool" aria-labelledby={`${toolMenuId}-spellcasting`}>
      <p className="spellcasting-tool--heading" id={slotsId}>
        Spell slots
      </p>
      <div className="spellcasting-tool--steppers" role="group" aria-labelledby={slotsId}>
        {LEVELS.map((level) => (
          <Stepper
            key={level}
            label={`${level}-level slots`}
            shortLabel={level}
            value={totalSpellSlots?.[level] ?? 0}
            max={maxSpellSlots[level]}
            onChange={(slots) => addTotalSpellSlots(creatureId, level, slots)}
          />
        ))}
      </div>
      <p className="spellcasting-tool--heading" id={spellsId}>
        Spells per day
      </p>
      <SpellAdder creatureId={creatureId} creatureName={creatureName} addSpell={addSpell} />
      {Object.keys(spells).length > 0 && (
        <div className="spellcasting-tool--spells" role="group" aria-labelledby={spellsId}>
          {Object.entries(spells).map(([key, { label, total }]) => (
            <Stepper
              key={key}
              label={`${label} uses per day`}
              shortLabel={label}
              value={total ?? 0}
              max={maxSpellsPerDay}
              onChange={(uses) => addSpellTotalUses(creatureId, key, uses)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
