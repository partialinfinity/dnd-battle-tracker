import { useId } from 'react';
import { MAX_LIMITED_USES, SPELL_LEVELS } from '../../../../domain/spellcasting';
import type { Limit } from '../../../../domain/types';

export type UsedAs = 'slots' | 'limitedUse' | 'atWill';

/** What the Add and Change forms set: the way it is used, its level, and a Limited Use's limit. */
export type UseFields = {
  usedAs: UsedAs;
  /** 0 for a cantrip, null for none. */
  level: number | null;
  limit: Limit['type'];
  rechargeFrom: number;
  uses: number;
};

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
 * Selects for how a spell is used, and for a Limited Use its limit and uses
 * (1 to 9; a Recharge has one). Way of use is offered by Change only, and not
 * for a spell that shares its uses.
 */
export default function SpellUseFields({
  fields,
  onChange,
  showUsedAs,
  sharesUses = false,
}: {
  fields: UseFields;
  onChange: (fields: UseFields) => void;
  showUsedAs: boolean;
  sharesUses?: boolean;
}) {
  const id = useId();
  const set = (change: Partial<UseFields>) => onChange({ ...fields, ...change });
  const limited = fields.usedAs === 'limitedUse';
  const field = (name: string, label: string, control: React.ReactNode) => (
    <div className="spell-field">
      <label htmlFor={`${id}-${name}`}>{label}</label>
      {control}
    </div>
  );

  return (
    <div className="spell-fields">
      {showUsedAs &&
        field(
          'used',
          'Used',
          <select
            id={`${id}-used`}
            value={fields.usedAs}
            disabled={sharesUses}
            onChange={(e) => set({ usedAs: e.target.value as UsedAs })}
          >
            {Object.entries(USED_AS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>,
        )}
      {field(
        'level',
        'Level',
        <select
          id={`${id}-level`}
          value={fields.level ?? ''}
          onChange={(e) => set({ level: e.target.value === '' ? null : Number(e.target.value) })}
        >
          <option value="">None</option>
          <option value="0">Cantrip</option>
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

/** The fields as the state manager takes them: a cantrip cast from slots is cast at will. */
export function spellUse({ usedAs, level, limit, rechargeFrom, uses }: UseFields) {
  if (usedAs === 'limitedUse') {
    const checked: Limit =
      limit === 'recharge' ? { type: 'recharge', from: rechargeFrom } : { type: limit };
    return { usedAs, level, limit: checked, total: limit === 'recharge' ? 1 : uses };
  }
  return { usedAs: usedAs === 'slots' && level === 0 ? ('atWill' as const) : usedAs, level };
}

/** Uses that a Limited Use can have: 1 to 9. */
export const usesValid = ({ usedAs, limit, uses }: UseFields) =>
  usedAs !== 'limitedUse' ||
  limit === 'recharge' ||
  (Number.isInteger(uses) && uses >= 1 && uses <= MAX_LIMITED_USES);
