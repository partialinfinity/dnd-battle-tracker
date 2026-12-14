import { isAvailable, pipName, spellPipGroups, type PipGroup } from '../../../display/spellPips';
import type { DisplayedCreature } from '../../../domain/types';

/**
 * Spell slots by level ("1st ●●○○") and per-day spells (diamonds), in the
 * conditions row under the HP bar. A filled dot is available, a ring spent:
 * tapping one uses a slot, or restores one. Players only see them.
 */
export default function SpellPips({
  creature,
  onChange,
  disabled = false,
}: {
  creature: DisplayedCreature;
  /** Sets how many of a level's slots, or a spell's uses, are spent. Absent for Players. */
  onChange?: (pips: PipGroup, used: number) => void;
  /** Greyed out, with why: a Controller's card while the Dungeon Master is away. */
  disabled?: string | false;
}) {
  const groups = spellPipGroups(creature);
  if (groups.length === 0) return null;
  return (
    <ul className="spell-pips" aria-label={`${creature.name} spellcasting`}>
      {groups.map((pips) => (
        <li
          key={`${pips.kind}-${pips.key}`}
          className={`spell-pips--group spell-pips--group__${pips.kind}`}
        >
          <span className="spell-pips--label" aria-hidden={onChange ? true : undefined}>
            {pips.label}
          </span>
          {Array.from({ length: pips.total }, (_, i) => {
            const available = isAvailable(pips, i);
            const className = `spell-pip${available ? ' spell-pip__available' : ''}`;
            if (!onChange) {
              return <span key={i} className={className} aria-hidden="true" />;
            }
            return (
              <button
                key={i}
                type="button"
                className={className}
                aria-label={pipName(pips, i)}
                title={disabled || (available ? 'Use' : 'Restore')}
                aria-disabled={disabled ? 'true' : undefined}
                onClick={() => {
                  if (!disabled) onChange(pips, available ? pips.used + 1 : pips.used - 1);
                }}
              />
            );
          })}
          {!onChange && (
            <span className="visually-hidden">
              {pips.total - pips.used} of {pips.total} available
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
