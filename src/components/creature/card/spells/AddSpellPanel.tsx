import { useId, useRef, useState, type FormEvent } from 'react';
import useSrdLookup from '../../../srd/useSrdLookup';
import DescriptionField from './DescriptionField';
import ReactionField from './ReactionField';
import SpellNameField from './SpellNameField';
import type { SrdMatch } from './SrdInfo';
import SpellUseFields, {
  limitedUse,
  spellUse,
  usesValid,
  type UsedAs,
  type UseFields,
} from './SpellUseFields';
import useSpellSearch from './useSpellSearch';
import { MAX_SPELL_NAME_LENGTH } from '../../../../domain/spellcasting';
import { getMonster, getSpell, type MonsterAbility } from '../../../../srd';
import { rechargeFrom } from '../../../../state/RechargeManager';
import type { AbilityDraft, DisplayedCreature, SpellDraft } from '../../../../domain/types';

/** What the Limited row adds: a spell, or an ability that isn't one. */
type Kind = 'spell' | 'ability';

/** An SRD ability's limit and uses, as the form's fields hold them. */
function abilityFields({ limit, total }: MonsterAbility): Partial<UseFields> {
  return {
    level: null,
    limit: limit.type,
    rechargeFrom: rechargeFrom(limit),
    uses: total,
  };
}

/**
 * A tab's Add form: an SRD spell search that adds what was typed as homebrew,
 * and how it is used. An SRD spell fills its level. On the Limited tab it
 * also lists the abilities of the Creature's SRD monster, which fill their
 * limit, and adds what was typed as a homebrew ability when Add as says so.
 * After Add it clears for the next, and says what was added.
 */
export default function AddSpellPanel({
  creature,
  usedAs,
  onAdd,
  onAddAbility,
}: {
  creature: DisplayedCreature;
  usedAs: UsedAs;
  onAdd: (spell: SpellDraft) => void;
  onAddAbility: (ability: AbilityDraft) => void;
}) {
  const { id: creatureId, srdMonster } = creature;
  const kindId = useId();
  const limited = usedAs === 'limitedUse';
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [added, setAdded] = useState('');
  const [kind, setKind] = useState<Kind>('spell');
  const [description, setDescription] = useState('');
  // Untouched (null), the box follows the SRD: its casting time, or the monster's Reactions.
  const [reaction, setReaction] = useState<boolean | null>(null);
  const [fields, setFields] = useState<UseFields>({
    usedAs,
    level: null,
    limit: 'perDay',
    rechargeFrom: 6,
    uses: 1,
  });
  // None for a Creature without an SRD monster: homebrew, an old save, or a
  // Controller's Creature with an Alias, which is sent without its monster.
  const monster = useSrdLookup(limited ? srdMonster : null, getMonster);
  const search = useSpellSearch(name, monster.value?.abilities ?? []);
  const srdAbility = kind === 'ability' ? search.findOwn(name) : undefined;
  const srdSpell = kind === 'spell' ? search.findSpell(name) : null;
  const spellText = useSrdLookup(srdSpell?.id, getSpell);
  const usesReaction =
    reaction ?? (srdAbility ? !!srdAbility.reaction : !!spellText.value?.reaction);
  // Sent when ticked, or unticked by hand: else left for the SRD.
  const reactionSent =
    usedAs !== 'atWill' && (usesReaction || reaction !== null) ? { reaction: usesReaction } : {};

  const changeName = (text: string) => {
    setName(text);
    // A name of the monster's ability, or of an SRD spell, says which it is.
    const ability = search.findOwn(text);
    const spell = search.findSpell(text);
    if (ability) {
      setKind('ability');
      setFields((current) => ({ ...current, ...abilityFields(ability) }));
    } else if (spell) {
      setKind('spell');
      setFields((current) => ({ ...current, level: spell.level }));
    }
  };

  const match: SrdMatch | null = srdAbility
    ? { name: srdAbility.name, ability: true, ...(srdMonster ? { srdMonster } : {}) }
    : srdSpell
      ? { name: srdSpell.name, srdSpell: srdSpell.id }
      : null;
  const valid =
    name.trim() !== '' && name.trim().length <= MAX_SPELL_NAME_LENGTH && usesValid(fields);
  const add = (e?: FormEvent) => {
    e?.preventDefault();
    if (!valid) return;
    const addedName = match?.name ?? name.trim();
    // The dialog stays open for the next: the name takes the focus back.
    setAdded(addedName);
    nameRef.current?.focus();
    const typed = description.trim() ? { description } : {};
    if (kind === 'ability') {
      onAddAbility({
        name: addedName,
        ...limitedUse(fields),
        ...(srdAbility && srdMonster ? { srdMonster } : {}),
        ...typed,
        ...reactionSent,
      });
    } else {
      onAdd({
        ...spellUse(fields),
        name: addedName,
        ...(srdSpell ? { srdSpell: srdSpell.id } : {}),
        ...typed,
        ...reactionSent,
      });
    }
    setName('');
    setDescription('');
    setReaction(null);
    setKind('spell');
    setFields((current) => ({ ...current, level: null }));
  };

  return (
    <form className="spell-add" onSubmit={add}>
      <SpellNameField
        id={`${creatureId}-${usedAs}-spell`}
        label={limited ? 'Spell or ability' : 'Spell'}
        selectLabel={limited ? 'Select spell or ability' : 'Select spell'}
        resultsLabel={limited ? 'Spell and ability search results' : 'Spell search results'}
        name={name}
        onChange={changeName}
        onSubmit={() => add()}
        results={search.results}
        match={match}
        added={added}
        message={search.message}
        inputRef={nameRef}
      />
      {limited && (
        <div className="spell-field">
          <label htmlFor={kindId}>Add as</label>
          <select
            id={kindId}
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as Kind);
              setFields((current) => ({ ...current, level: null }));
            }}
          >
            <option value="spell">Spell</option>
            <option value="ability">Ability</option>
          </select>
        </div>
      )}
      <SpellUseFields fields={fields} onChange={setFields} ability={kind === 'ability'} />
      {/* An at will spell is never used from its pill, so it marks nothing. */}
      {usedAs !== 'atWill' && <ReactionField checked={usesReaction} onChange={setReaction} />}
      <DescriptionField value={description} onChange={setDescription} />
      <button type="submit" className="spell-popover--action" disabled={!valid}>
        Add
      </button>
    </form>
  );
}
