import type { ToolMenuProps } from '../toolbar';
import NotesTool from '../tools/NotesTool';

export function NotesToolMenu({ creature, creatureManagement }: ToolMenuProps) {
  const { notes, id, name } = creature;
  const { addNoteToCreature, updateNoteForCreature, removeNoteFromCreature } = creatureManagement;
  return (
    <div className="creature-toolbar--grid creature-toolbar--entrance">
      <NotesTool
        name={name}
        id={id}
        addNoteToCreature={addNoteToCreature}
        updateNoteForCreature={updateNoteForCreature}
        removeNoteFromCreature={removeNoteFromCreature}
        notes={notes}
      />
    </div>
  );
}
