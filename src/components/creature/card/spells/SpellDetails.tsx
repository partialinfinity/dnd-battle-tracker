import { useState, type FormEvent } from 'react';
import SpellUseFields, { spellUse, usesValid, USED_AS, type UseFields } from './SpellUseFields';
import DescriptionField from './DescriptionField';
import SrdText from './SrdText';
import useSpellLookup from './useSpellLookup';
import { levelLabel, limitLabel } from '../../../../display/spellRows';
import { isAbility, type Located } from '../../../../state/SpellsAndAbilitiesManager';
import type { SpellChange } from '../../../../domain/types';

/** A spell as its details have it: the spell, and the entry that says how it is used. */
export type SpellInEntry = Pick<Located, 'spell' | 'entry'>;

function summary({ spell, entry }: SpellInEntry) {
  const level =
    spell.level === undefined || spell.level === null ? 'No level' : levelLabel(spell.level);
  const levelText = level === 'Cantrip' || level === 'No level' ? level : `${level} level`;
  if (entry.usedAs === 'limitedUse') {
    if (isAbility(entry)) return `Ability · ${limitLabel(entry.limit, entry.total)}`;
    const shared = entry.spells.length > 1 ? ` · ${entry.name}, shared` : '';
    return `${levelText} · ${limitLabel(entry.limit, entry.total)}${shared}`;
  }
  if (entry.usedAs === 'atWill') return `${levelText} · At will`;
  return `${levelText} · ${USED_AS.slots}`;
}

type ChangeFields = UseFields & { description: string };

function fieldsOf({ spell, entry }: SpellInEntry): ChangeFields {
  const limited = entry.usedAs === 'limitedUse' ? entry : null;
  return {
    usedAs: entry.usedAs === 'legendaryAction' ? 'atWill' : entry.usedAs,
    level: spell.level ?? null,
    limit: limited?.limit.type ?? 'perDay',
    rechargeFrom: limited?.limit.type === 'recharge' ? limited.limit.from : 6,
    uses: limited?.total ?? 1,
    description: spell.description ?? '',
  };
}

/**
 * A spell's details: its level and how it is used, what was typed about it,
 * then what the SRD says of it, looked up on this device. Change sets its
 * level, description, and a Limited Use's limit and count; Remove takes it off.
 */
export default function SpellDetails({
  inEntry,
  onChange,
  onRemove,
  disabled,
}: {
  inEntry: SpellInEntry;
  /** Absent where nothing can be changed. */
  onChange?: (change: SpellChange) => void;
  onRemove?: () => void;
  disabled?: string | false;
}) {
  const [fields, setFields] = useState<ChangeFields | null>(null);
  const { entry, spell } = inEntry;
  const ability = isAbility(entry);
  const found = useSpellLookup(spell, ability);

  if (fields) {
    const save = (e: FormEvent) => {
      e.preventDefault();
      if (!usesValid(fields)) return;
      onChange?.({ ...spellUse(fields), description: fields.description });
      setFields(null);
    };
    return (
      <form className="spell-change" onSubmit={save}>
        <SpellUseFields
          fields={fields}
          onChange={(use) => setFields({ ...fields, ...use })}
          allowCantrip={entry.usedAs !== 'slots'}
          ability={ability}
        />
        <DescriptionField
          value={fields.description}
          onChange={(description) => setFields({ ...fields, description })}
        />
        <div className="spell-popover--actions">
          <button type="submit" className="spell-popover--action" disabled={!usesValid(fields)}>
            Save
          </button>
          <button type="button" className="spell-popover--quiet" onClick={() => setFields(null)}>
            Cancel
          </button>
        </div>
      </form>
    );
  }

  const notes = found.status === 'ready' ? found.notes : null;
  return (
    <>
      <p className="spell-details--summary">{summary(inEntry)}</p>
      {spell.description && <p className="spell-details--own">{spell.description}</p>}
      {notes && (
        <p className="spell-details--notes" role="note" aria-label="From its stat block">
          <span aria-hidden="true">Stat block: </span>
          {notes}
        </p>
      )}
      <SrdText found={found} />
      {onChange && onRemove && (
        <div className="spell-popover--actions">
          <button
            type="button"
            className="spell-popover--action"
            aria-disabled={disabled ? 'true' : undefined}
            title={disabled || undefined}
            onClick={() => !disabled && setFields(fieldsOf(inEntry))}
          >
            Change
          </button>
          <button
            type="button"
            className="spell-popover--quiet"
            aria-disabled={disabled ? 'true' : undefined}
            title={disabled || undefined}
            onClick={() => !disabled && onRemove()}
          >
            Remove
          </button>
        </div>
      )}
    </>
  );
}
