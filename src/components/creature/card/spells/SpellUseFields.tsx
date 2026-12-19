import { useId, type ReactNode } from 'react';
import { MAX_LIMITED_USES, SPELL_LEVELS } from '../../../../domain/spellcasting';
import type { Limit, SpellUse } from '../../../../domain/types';

/** How a spell is used, as its row says: from slots, as a Limited Use, or at will. */
export type UsedAs = SpellUse['usedAs'];

/** What the Add and Change forms set: a spell's level, and a Limited Use's limit. */
export type UseFields = {
  usedAs: UsedAs;
  /** 0 for a cantrip, null for none. */
  level: number | null;
  limit: Limit['type'];
  rechargeFrom: number;
  uses: number;
};

/** Each row's label. */
export const USED_AS: Record<UsedAs, string> = {
  slots: 'Slots',
  limitedUse: 'Limited',
  atWill: 'At will',
};

const LIMITS: Record<Limit['type'], string> = {
  perDay: 'Per day',
  perRest: 'Per rest',
  recharge: 'Recharge',
};

/**
 * A spell's level, and for a Limited Use its limit and uses (1 to 9; a
 * Recharge has one). The way it is used is its row's.
 */
export default function SpellUseFields({
  fields,
  onChange,
  allowCantrip = true,
  ability = false,
}: {
  fields: UseFields;
  onChange: (fields: UseFields) => void;
  /** Change keeps a slot spell in Slots, where a cantrip can't be. */
  allowCantrip?: boolean;
  /** An ability isn't a spell: it has no level. */
  ability?: boolean;
}) {
  const id = useId();
  const set = (change: Partial<UseFields>) => onChange({ ...fields, ...change });
  const limited = fields.usedAs === 'limitedUse';
  const field = (name: string, label: string, control: ReactNode) => (
    <div className="spell-field">
      <label htmlFor={`${id}-${name}`}>{label}</label>
      {control}
    </div>
  );

  return (
    <div className="spell-fields">
      {!ability &&
        field(
          'level',
          'Level',
          <select
            id={`${id}-level`}
            value={fields.level ?? ''}
            onChange={(e) => set({ level: e.target.value === '' ? null : Number(e.target.value) })}
          >
            <option value="">None</option>
            {allowCantrip && <option value="0">Cantrip</option>}
            {SPELL_LEVELS.map((level, i) => (
              <option key={level} value={i + 1}>
                {level}
              </option>
            ))}
          </select>,
        )}
      {limited &&
        field(
          'limit',
          'Limit',
          <select
            id={`${id}-limit`}
            value={fields.limit}
            onChange={(e) => set({ limit: e.target.value as Limit['type'] })}
          >
            {Object.entries(LIMITS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>,
        )}
      {limited &&
        fields.limit === 'recharge' &&
        field(
          'from',
          'Recharges on',
          <select
            id={`${id}-from`}
            value={fields.rechargeFrom}
            onChange={(e) => set({ rechargeFrom: Number(e.target.value) })}
          >
            {[2, 3, 4, 5, 6].map((from) => (
              <option key={from} value={from}>
                {from === 6 ? '6' : `${from}–6`}
              </option>
            ))}
          </select>,
        )}
      {limited &&
        fields.limit !== 'recharge' &&
        field(
          'uses',
          'Uses',
          <input
            id={`${id}-uses`}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_LIMITED_USES}
            value={Number.isNaN(fields.uses) ? '' : fields.uses}
            onChange={(e) => set({ uses: e.target.valueAsNumber })}
          />,
        )}
    </div>
  );
}

/** A Limited Use's limit and uses, from the fields: a Recharge has one. */
export function limitedUse({ limit, rechargeFrom, uses }: UseFields): {
  limit: Limit;
  total: number;
} {
  if (limit === 'recharge') return { limit: { type: 'recharge', from: rechargeFrom }, total: 1 };
  return { limit: { type: limit }, total: uses };
}

/** The fields as the state manager takes them: a cantrip added to Slots is cast at will. */
export function spellUse(fields: UseFields): SpellUse {
  const { usedAs, level } = fields;
  if (usedAs === 'limitedUse') return { usedAs, level, ...limitedUse(fields) };
  return { usedAs: usedAs === 'slots' && level === 0 ? 'atWill' : usedAs, level };
}

/** Uses that a Limited Use can have: 1 to 9. */
export const usesValid = ({ usedAs, limit, uses }: UseFields) =>
  usedAs !== 'limitedUse' ||
  limit === 'recharge' ||
  (Number.isInteger(uses) && uses >= 1 && uses <= MAX_LIMITED_USES);
