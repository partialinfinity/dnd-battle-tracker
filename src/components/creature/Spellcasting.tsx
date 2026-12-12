import { isSpellLevel, maxSpellSlots, maxSpellsPerDay } from '../../domain/spellcasting';
import type { Spells, SpellSlots } from '../../domain/types';

type Meter = { total?: number; used?: number; spellKey: string; label: string };

function isFull(total: number | undefined, used: number | undefined, key: string) {
  if (total !== undefined) return total === used;

  const max = isSpellLevel(key) ? maxSpellSlots[key] : undefined;
  if (max) return max === used;

  return maxSpellsPerDay === used;
}

function isWideFormat(meters: Meter[]) {
  return meters.findIndex(({ label }) => label.length >= 15) > -1;
}

function meter(max: number, now: number) {
  return Array.from({ length: maxSpellsPerDay }).reduce<React.ReactElement[]>((slots, _, i) => {
    const key = slots.length;
    const slotClass = i < max ? 'spell-meter__slot' : '';
    const filledClass = i < now ? 'spell-meter__filled' : '';
    const slot = <div className={`${slotClass} ${filledClass}`} key={key} />;
    return [...slots, slot];
  }, []);
}

function SpellMeter({ total, used, spellKey, label, id }: Meter & { id: number }) {
  const max = total || used || 0;
  if (max === 0) return null;
  const now = used || 0;

  const fullClass = isFull(total, used, spellKey) ? 'spell-meter--label__full' : '';
  const meterId = `${id}-spellcasting-${spellKey}`;
  return (
    <div className="spell-meter--container">
      <div className={`spell-meter--label ${fullClass}`} id={meterId}>
        {label}
      </div>
      <div
        className="spell-meter"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={now}
        aria-labelledby={meterId}
      >
        {meter(max, now)}
      </div>
    </div>
  );
}

export default function Spellcasting({
  totalSpellSlots,
  usedSpellSlots,
  spells = {},
  id,
}: {
  totalSpellSlots?: SpellSlots | null;
  usedSpellSlots?: SpellSlots | null;
  spells?: Spells;
  id: number;
}) {
  const spellSlotMeters = (Object.keys(maxSpellSlots) as (keyof typeof maxSpellSlots)[])
    .map((level): Meter | null => {
      const total = totalSpellSlots?.[level];
      const used = usedSpellSlots?.[level];
      const label = `${level} Level`;
      if (!total && !used) return null;
      return {
        total,
        used,
        spellKey: level,
        label,
      };
    })
    .filter((_): _ is Meter => _ !== null);

  const spellMeters = Object.keys(spells)
    .map((key): Meter | null => {
      const spell = spells[key];
      const { total, used, label } = spell;
      if (!total && !used) return null;
      return {
        total,
        used,
        spellKey: key,
        label,
      };
    })
    .filter((_): _ is Meter => _ !== null);

  const meters = [...spellSlotMeters, ...spellMeters];

  if (meters.length === 0) return null;

  const formatClass = isWideFormat(meters) ? 'spell-meters__wide' : 'spell-meters__slim';

  return (
    <div className={`avoid-break ${formatClass}`}>
      <div className="creature-note-list--label">Spellcasting</div>
      {meters.map(({ total, used, spellKey, label }) => (
        <SpellMeter
          total={total}
          used={used}
          spellKey={spellKey}
          label={label}
          id={id}
          key={spellKey}
        />
      ))}
    </div>
  );
}
