import { useState, useEffect } from 'react';
import ComboboxList from '../../form/ComboboxList';
import DragonHeadIcon from '../../glyphs/DragonHeadIcon';
import { listMonsters, type MonsterSummary } from '../../../srd';

export type MonsterOption = MonsterSummary & { text: string };

function getFilteredMonsters(name: string, monsterData: MonsterSummary[]): MonsterOption[] {
  if (name.length < 2) return [];
  return monsterData
    .filter((monster) => monster.name.toLowerCase().includes(name.toLowerCase()))
    .map((monster) => ({ ...monster, text: monster.name }));
}

export default function Name({
  name,
  setName,
  onSelectMonster,
  inputRef,
  error,
}: {
  name: string;
  setName: (name: string) => void;
  onSelectMonster: (monster: MonsterOption) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  error: string;
}) {
  const [monsterData, setMonsterData] = useState<MonsterSummary[]>([]);

  useEffect(() => {
    listMonsters().then(
      setMonsterData,
      // Without the list, there is nothing to search: a name is typed by hand.
      () => {},
    );
  }, []);

  return (
    <ComboboxList
      value={name}
      setValue={setName}
      list={getFilteredMonsters(name, monsterData)}
      id="create-creature-form-name"
      dropdownId="create-creature-form-name-dropdown"
      dropdownLabel="Select creature"
      label="Name"
      placeholder="Name, or search SRD monsters"
      decoration={<DragonHeadIcon size={18} />}
      listAriaLabel="Creature search results"
      inputAriaLabel="create creature form. Name (required)"
      inputAriaLabelItemSelected="create creature form. Name (required)"
      onItemSubmit={onSelectMonster}
      inputRef={inputRef}
      error={error}
      customClasses="create-creature-form--field create-creature-form--field__name"
      spellCheck={false}
      required
    />
  );
}
