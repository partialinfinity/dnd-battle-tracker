import { useState } from 'react';
import { NotebookPen, Plus, Trash } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import ComboboxList from '../../../form/ComboboxList';
import { MAX_NOTE_LENGTH } from '../../../../domain/limits';
import type { Note } from '../../../../domain/types';
import type { CreatureManagement } from '../../../app/creatureManagement';

export default function NotesTool({
  name,
  id,
  addNoteToCreature,
  updateNoteForCreature,
  removeNoteFromCreature,
  notes: allNotes,
}: {
  name: string;
  id: number;
  notes: Note[];
} & Pick<
  CreatureManagement,
  'addNoteToCreature' | 'updateNoteForCreature' | 'removeNoteFromCreature'
>) {
  const [value, setValue] = useState('');

  const notes = allNotes.filter((note) => note.text.toLowerCase().includes(value.toLowerCase()));

  const notesDropdownId = `notes-dropdown-${id}`;
  const notesAriaLabel = `${name} notes`;

  const handleNoteSubmit = (removeItem: boolean | null, selectedItem: Note | null) => {
    if (removeItem) {
      // The remove control shows only while a note is selected.
      removeNoteFromCreature(id, selectedItem!, false);
    } else if (value) {
      if (selectedItem) {
        updateNoteForCreature(id, selectedItem.id, value);
      } else {
        addNoteToCreature(id, value, false);
      }
    }
  };

  const handleRemoveItem = (note: Note) => {
    removeNoteFromCreature(id, note, false);
  };

  const inputAriaLabel = `add note for ${name}`;
  const inputAriaLabelItemSelected = `edit note for ${name}`;
  const rightControls = {
    rightTitle: 'Add Note',
    RightSubmitIcon: <Plus {...iconProps} />,
  };
  const rightControlsItemSelected = {
    rightTitle: 'Edit Note',
    RightSubmitIcon: <NotebookPen {...iconProps} />,
  };
  const leftControls = {};
  const leftControlsItemSelected = {
    leftTitle: 'Remove note',
    LeftSubmitIcon: <Trash {...iconProps} />,
  };

  return (
    <ComboboxList
      value={value}
      setValue={setValue}
      list={notes}
      id={`notes-wrapper-${id}`}
      dropdownId={notesDropdownId}
      dropdownLabel="Edit note"
      label="Notes"
      inputAriaLabel={inputAriaLabel}
      inputAriaLabelItemSelected={inputAriaLabelItemSelected}
      listAriaLabel={notesAriaLabel}
      rightControls={rightControls}
      rightControlsItemSelected={rightControlsItemSelected}
      leftControls={leftControls}
      leftControlsItemSelected={leftControlsItemSelected}
      handleSubmit={handleNoteSubmit}
      formHandler={handleNoteSubmit}
      handleRemoveItem={handleRemoveItem}
      maxLength={MAX_NOTE_LENGTH}
    />
  );
}
