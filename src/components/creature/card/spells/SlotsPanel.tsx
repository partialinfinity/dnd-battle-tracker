import Stepper from './Stepper';
import { maxSpellSlots, SPELL_LEVELS } from '../../../../domain/spellcasting';
import { levelHasSlotSpells } from '../../../../state/SpellsAndAbilitiesManager';
import type { DisplayedCreature, SpellLevel } from '../../../../domain/types';

/** The Slots tab: the slots per level. A level its spells are cast from keeps a slot. */
export default function SlotsPanel({
  creature: { totalSpellSlots, spellsAndAbilities },
  onSetSlots,
}: {
  creature: DisplayedCreature;
  onSetSlots: (level: SpellLevel, slots: number) => void;
}) {
  return (
    <fieldset className="spell-slots">
      <legend>Slots per level</legend>
      {SPELL_LEVELS.map((level, i) => (
        <Stepper
          key={level}
          label={`${level}-level slots`}
          shortLabel={level}
          value={totalSpellSlots?.[level] ?? 0}
          min={levelHasSlotSpells(spellsAndAbilities, i + 1) ? 1 : 0}
          max={maxSpellSlots[level]}
          onChange={(slots) => onSetSlots(level, slots)}
        />
      ))}
    </fieldset>
  );
}
