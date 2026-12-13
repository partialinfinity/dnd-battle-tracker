import { useState, useContext } from 'react';
import { Plus } from 'lucide-react';
import { iconProps } from '../../../../glyphs/iconProps';
import ComboboxList from '../../../../form/ComboboxList';
import SrdContext from '../../../../app/SrdContext';
import type { CreatureManagement } from '../../../../app/creatureManagement';

/** Searches the SRD's spells and adds one to the Creature's spells per day. */
export default function SpellAdder({
  creatureId,
  creatureName,
  addSpell,
}: {
  creatureId: number;
  creatureName: string;
} & Pick<CreatureManagement, 'addSpell'>) {
  const [name, setName] = useState('');
  // The Dungeon Master app provides the SRD around every creature toolbar.
  const { spellList } = useContext(SrdContext)!;
  const spellRightControls = {
    rightTitle: 'Add spell',
    RightSubmitIcon: <Plus {...iconProps} />,
  };

  const handleSubmit = () => addSpell(creatureId, name);

  return (
    <div className="spellcasting-spell-input">
      <ComboboxList
        value={name}
        setValue={setName}
        list={spellList.search(name)}
        id={`${creatureId}-spells`}
        dropdownId={`${creatureId}-spells-dropdown`}
        dropdownLabel="Select spell"
        label="Spells"
        listAriaLabel="Spell search results"
        inputAriaLabel={`Add spells for ${creatureName}`}
        inputAriaLabelItemSelected={`Add spells for ${creatureName}`}
        rightControls={spellRightControls}
        rightControlsItemSelected={spellRightControls}
        handleSubmit={handleSubmit}
        formHandler={handleSubmit}
        spellCheck={false}
      />
    </div>
  );
}
