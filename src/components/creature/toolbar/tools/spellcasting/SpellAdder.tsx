import { useState, useContext, useMemo } from 'react';
import { Plus } from 'lucide-react';
import { iconProps } from '../../../../glyphs/iconProps';
import ComboboxList from '../../../../form/ComboboxList';
import SrdContext from '../../../../app/SrdContext';
import useSrdList from '../../../../app/useSrdList';
import { SpellList } from '../../../../../domain/spellcasting';
import { listSpells } from '../../../../../srd';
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
  // A Controller, on a Player's device, types a spell's name unprompted.
  const loadsSrd = useContext(SrdContext);
  const searching = name.length >= 2;
  const spells = useSrdList(loadsSrd ? listSpells : null, searching);
  const spellList = useMemo(() => new SpellList(spells.items ?? []), [spells.items]);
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
      <p role="status" className="spellcasting-spell-status">
        {searching && spells.failed && "SRD unavailable: type the spell's name."}
        {searching && spells.loading && 'Loading SRD spells…'}
      </p>
    </div>
  );
}
