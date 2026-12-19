import { maxSpellSlots, maxSpellsPerDay } from '../../../../../domain/spellcasting';
import { spellcastingMenuSpells } from '../../../../../state/SpellsAndAbilitiesManager';
import Stepper from './Stepper';
import SpellAdder from './SpellAdder';
import type { SpellLevel, SpellOrAbility, SpellSlots } from '../../../../../domain/types';
import type { CreatureManagement } from '../../../../app/creatureManagement';

const LEVELS = Object.keys(maxSpellSlots) as SpellLevel[];

/**
 * The Spellcasting menu: how many slots of each level, and how many times a
 * day each spell can be cast. Using them is the pips on the card. Spells that
 * share their uses keep at least 1.
 */
export default function SpellcastingTool({
  creatureId,
  creatureName,
  toolMenuId,
  totalSpellSlots,
  addTotalSpellSlots,
  addSpell,
  setUsesPerDay,
  spellsAndAbilities = [],
}: {
  creatureId: number;
  creatureName: string;
  toolMenuId: string;
  totalSpellSlots?: SpellSlots | null;
  spellsAndAbilities?: SpellOrAbility[];
} & Pick<CreatureManagement, 'addTotalSpellSlots' | 'addSpell' | 'setUsesPerDay'>) {
  const slotsId = `${toolMenuId}-spell-slots`;
  const spellsId = `${toolMenuId}-spells-per-day`;
  const spells = spellcastingMenuSpells(spellsAndAbilities);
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
      {spells.length > 0 && (
        <div className="spellcasting-tool--spells" role="group" aria-labelledby={spellsId}>
          {spells.map(({ id, name, total, shared }) => (
            <Stepper
              key={id}
              label={`${name} uses per day`}
              shortLabel={name}
              value={total}
              min={shared ? 1 : 0}
              max={maxSpellsPerDay}
              onChange={(uses) => setUsesPerDay(creatureId, id, uses)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
