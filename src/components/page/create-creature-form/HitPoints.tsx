import ComboboxList from '../../form/ComboboxList';
import Switch from '../../form/Switch';
import Rollable, { type RollableHandle } from '../../form/Rollable';
import type { MonsterStats } from '../../../client/dnd5eapi';

function getHpOptions(creatureStats: MonsterStats | null) {
  if (!creatureStats) return [];
  const { hit_points: hitPoints, hit_points_roll: hitPointsRoll } = creatureStats;
  const hp = hitPoints ? [{ text: hitPoints, id: 'hp', title: 'Select average HP' }] : [];
  const hpRoll = hitPointsRoll
    ? [{ text: hitPointsRoll, id: 'hp-roll', title: 'Select HP dice' }]
    : [];
  return [...hp, ...hpRoll];
}

export default function HitPoints({
  hp,
  setHp,
  creatureStats,
  inputRef,
  error,
  rollEachHp,
  toggleRollEachHp,
}: {
  hp: string | number;
  setHp: (hp: string | number) => void;
  creatureStats: MonsterStats | null;
  inputRef: React.Ref<RollableHandle>;
  error: string;
  rollEachHp: boolean;
  toggleRollEachHp: () => void;
}) {
  return (
    <div className="create-creature-form--item__number create-creature-form--rollable">
      <Rollable
        value={hp}
        setValue={setHp}
        Component={ComboboxList}
        ref={inputRef}
        min="1"
        error={error}
        list={getHpOptions(creatureStats)}
        id="create-creature-form-hp"
        dropdownId="create-creature-form-hp-dropdown"
        dropdownLabel="Select HP option"
        label="HP (optional)"
        listAriaLabel="Creature HP options"
        inputAriaLabel="create creature form. Hit points (optional)"
        inputAriaLabelItemSelected="create creature form. Hit points (optional)"
        resetOnSubmit={false}
      />
      <Switch label="Roll HP for each" checked={rollEachHp} onChange={toggleRollEachHp} />
    </div>
  );
}
