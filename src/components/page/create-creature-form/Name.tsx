import ComboboxList from '../../form/ComboboxList';
import { MAX_CREATURE_NAME_LENGTH } from '../../../domain/limits';
import DragonHeadIcon from '../../glyphs/DragonHeadIcon';
import type { MonsterSummary } from '../../../srd';
import { hotkeys } from '../../../hotkeys/hotkeys';
import { hotkeyHint } from '../../../hotkeys/keyCaps';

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
  monsters,
  inputRef,
  error,
}: {
  name: string;
  setName: (name: string) => void;
  onSelectMonster: (monster: MonsterOption) => void;
  monsters: MonsterSummary[];
  inputRef: React.RefObject<HTMLInputElement | null>;
  error: string;
}) {
  return (
    <ComboboxList
      value={name}
      setValue={setName}
      list={getFilteredMonsters(name, monsters)}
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
      inputHint={hotkeyHint('Name', hotkeys.createCreature)}
      error={error}
      customClasses="create-creature-form--field create-creature-form--field__name"
      spellCheck={false}
      maxLength={MAX_CREATURE_NAME_LENGTH}
      required
    />
  );
}
