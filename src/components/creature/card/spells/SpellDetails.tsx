import { useState, type FormEvent } from 'react';
import SpellUseFields, { spellUse, usesValid, USED_AS, type UseFields } from './SpellUseFields';
import DescriptionField from './DescriptionField';
import ReactionField from './ReactionField';
import SrdText from './SrdText';
import useSpellLookup, { type SpellLookup } from './useSpellLookup';
import { levelLabel, limitLabel } from '../../../../display/spellRows';
import { isAbility, usesReaction, type Located } from '../../../../state/SpellsAndAbilitiesManager';
import { LegendaryFields } from './AddLegendaryPanel';
import type { LegendaryActionChange, SpellChange } from '../../../../domain/types';

/** A spell as its details have it: the spell, and the entry that says how it is used. */
export type SpellInEntry = Pick<Located, 'spell' | 'entry'>;

function summary({ spell, entry }: SpellInEntry) {
  const level =
    spell.level === undefined || spell.level === null ? 'No level' : levelLabel(spell.level);
  const levelText = level === 'Cantrip' || level === 'No level' ? level : `${level} level`;
  if (entry.usedAs === 'legendaryAction') {
    const once = entry.oncePerTurn ? ' · Once until its next turn' : '';
    const spellLevel = entry.spell ? `${levelText} · ` : '';
    return `${spellLevel}Legendary Action · Costs ${entry.cost}${once}`;
  }
  if (entry.usedAs === 'limitedUse') {
    if (isAbility(entry)) return `Ability · ${limitLabel(entry.limit, entry.total)}`;
    const shared = entry.spells.length > 1 ? ` · ${entry.name}, shared` : '';
    return `${levelText} · ${limitLabel(entry.limit, entry.total)}${shared}`;
  }
  if (entry.usedAs === 'atWill') return `${levelText} · At will`;
  return `${levelText} · ${USED_AS.slots}`;
}

type ChangeFields = UseFields & { description: string; reaction: boolean };

type LegendaryChangeFields = { cost: number; oncePerTurn: boolean; description: string };

/** Its own flag, or its Limited Use's, else what the SRD says. */
function reactionOf({ spell, entry }: SpellInEntry, found: SpellLookup) {
  if (spell.reaction !== undefined || entry.reaction !== undefined)
    return usesReaction(entry, spell);
  if (found.status !== 'ready') return false;
  return !!found.text?.reaction || !!found.abilityReaction;
}

function fieldsOf({ spell, entry }: SpellInEntry, reaction: boolean): ChangeFields {
  const limited = entry.usedAs === 'limitedUse' ? entry : null;
  return {
    usedAs: entry.usedAs === 'legendaryAction' ? 'atWill' : entry.usedAs,
    level: spell.level ?? null,
    limit: limited?.limit.type ?? 'perDay',
    rechargeFrom: limited?.limit.type === 'recharge' ? limited.limit.from : 6,
    uses: limited?.total ?? 1,
    description: spell.description ?? '',
    reaction,
  };
}

/**
 * A spell's details: its level and how it is used, what was typed about it,
 * then what the SRD says of it, looked up on this device. Change sets its
 * level, description, whether it uses a Reaction, and a Limited Use's limit and
 * count; Remove takes it off.
 */
export default function SpellDetails({
  inEntry,
  onChange,
  onChangeLegendary,
  onRemove,
  disabled,
}: {
  inEntry: SpellInEntry;
  /** Absent where nothing can be changed. */
  onChange?: (change: SpellChange) => void;
  /** A Legendary Action's change: the Dungeon Master's alone. */
  onChangeLegendary?: (change: LegendaryActionChange) => void;
  onRemove?: () => void;
  disabled?: string | false;
}) {
  const [fields, setFields] = useState<ChangeFields | null>(null);
  const [legendaryFields, setLegendaryFields] = useState<LegendaryChangeFields | null>(null);
  const { entry, spell } = inEntry;
  // A Legendary Action that isn't a spell has its text in its monster's stat block.
  const legendary = entry.usedAs === 'legendaryAction' ? entry : null;
  const ability = isAbility(entry) || (!!legendary && !legendary.spell);
  const found = useSpellLookup(spell, ability);

  if (legendary && legendaryFields) {
    const save = (e: FormEvent) => {
      e.preventDefault();
      onChangeLegendary?.(legendaryFields);
      setLegendaryFields(null);
    };
    return (
      <form className="spell-change" onSubmit={save}>
        <LegendaryFields
          {...legendaryFields}
          onChange={(change) => setLegendaryFields({ ...legendaryFields, ...change })}
        />
        <DescriptionField
          value={legendaryFields.description}
          onChange={(description) => setLegendaryFields({ ...legendaryFields, description })}
        />
        <div className="spell-popover--actions">
          <button type="submit" className="spell-popover--action">
            Save
          </button>
          <button
            type="button"
            className="spell-popover--quiet"
            onClick={() => setLegendaryFields(null)}
          >
            Cancel
          </button>
        </div>
      </form>
    );
  }

  if (fields) {
    const save = (e: FormEvent) => {
      e.preventDefault();
      if (!usesValid(fields)) return;
      // Sent when it differs from what the spell has: so the SRD's own stays the SRD's.
      const changed = entry.usedAs !== 'atWill' && fields.reaction !== usesReaction(entry, spell);
      const sent = changed ? { reaction: fields.reaction } : {};
      onChange?.({ ...spellUse(fields), description: fields.description, ...sent });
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
        {entry.usedAs !== 'atWill' && (
          <ReactionField
            checked={fields.reaction}
            onChange={(reaction) => setFields({ ...fields, reaction })}
          />
        )}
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
            onClick={() => {
              if (disabled) return;
              if (legendary) {
                const { cost, oncePerTurn, description = '' } = legendary;
                setLegendaryFields({ cost, oncePerTurn, description: description ?? '' });
              } else setFields(fieldsOf(inEntry, reactionOf(inEntry, found)));
            }}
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
