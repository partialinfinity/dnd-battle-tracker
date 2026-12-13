import type { ToolMenuProps } from '../toolbar';
import ConditionsTool from '../tools/ConditionsTool';

export function ConditionsToolMenu({ creature, creatureManagement, toolMenuId }: ToolMenuProps) {
  const { id, conditions: creatureConditions } = creature;
  const { addNoteToCreature, removeNoteFromCreature } = creatureManagement;
  return (
    <div className="creature-toolbar--entrance">
      <ConditionsTool
        id={id}
        creatureConditions={creatureConditions}
        addNoteToCreature={addNoteToCreature}
        removeNoteFromCreature={removeNoteFromCreature}
        toolMenuId={toolMenuId}
      />
    </div>
  );
}
