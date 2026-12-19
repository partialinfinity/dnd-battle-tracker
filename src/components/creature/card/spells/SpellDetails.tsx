import { useState, type FormEvent } from 'react';
import SpellUseFields, { spellUse, usesValid, USED_AS, type UseFields } from './SpellUseFields';
import { levelLabel, limitLabel } from '../../../../display/spellRows';
import type { Spell, SpellOrAbility, SpellUse } from '../../../../domain/types';

/** A spell as its details have it: the spell, and the entry that says how it is used. */
export type SpellInEntry = { spell: Spell; entry: SpellOrAbility };

function summary({ spell, entry }: SpellInEntry) {
  const level =
    spell.level === undefined || spell.level === null ? 'No level' : levelLabel(spell.level);
  const levelText = level === 'Cantrip' || level === 'No level' ? level : `${level} level`;
  if (entry.usedAs === 'limitedUse') {
    const shared = entry.spells.length > 1 ? ` · ${entry.name}, shared` : '';
    return `${levelText} · ${limitLabel(entry.limit, entry.total)}${shared}`;
  }
  if (entry.usedAs === 'atWill') return `${levelText} · At will`;
  return `${levelText} · ${USED_AS.slots}`;
}

function fieldsOf({ spell, entry }: SpellInEntry): UseFields {
  const limited = entry.usedAs === 'limitedUse' ? entry : null;
  return {
    usedAs: entry.usedAs === 'legendaryAction' ? 'atWill' : entry.usedAs,
    level: spell.level ?? null,
    limit: limited?.limit.type ?? 'perDay',
    rechargeFrom: limited?.limit.type === 'recharge' ? limited.limit.from : 6,
    uses: limited?.total ?? 1,
  };
}

/**
 * A spell's details: its level and how it is used, with Change (level, way of
 * use, and a Limited Use's limit and count) and Remove. SRD text comes later.
 */
export default function SpellDetails({
  inEntry,
  onChange,
  onRemove,
  disabled,
}: {
  inEntry: SpellInEntry;
  /** Absent where nothing can be changed. */
  onChange?: (change: SpellUse) => void;
  onRemove?: () => void;
  disabled?: string | false;
}) {
  const [fields, setFields] = useState<UseFields | null>(null);
  const { entry } = inEntry;

  if (fields) {
    const save = (e: FormEvent) => {
      e.preventDefault();
      if (!usesValid(fields)) return;
      onChange?.(spellUse(fields) as SpellUse);
      setFields(null);
    };
    return (
      <form className="spell-change" onSubmit={save}>
        <SpellUseFields
          fields={fields}
          onChange={setFields}
          showUsedAs
          sharesUses={entry.usedAs === 'limitedUse' && entry.spells.length > 1}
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

  return (
    <>
      <p className="spell-details--summary">{summary(inEntry)}</p>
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
