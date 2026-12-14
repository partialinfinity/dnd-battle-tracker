import { HeartCrack, HeartPulse } from 'lucide-react';
import type { ToolMenuProps } from '../toolbar';
import { iconProps } from '../../../glyphs/iconProps';
import MaxHitPointsTool from '../tools/MaxHitPointsTool';
import TemporaryHitPointsTool from '../tools/TemporaryHitPointsTool';
import ShowHitPointsTool from '../tools/ShowHitPointsTool';

/**
 * The HP menu, from the ▾ on the HP field: Temp HP, Max HP, Down or
 * Stabilize, and whether Players see the hit points.
 */
export function HpToolMenu({ creature, creatureManagement, controller }: ToolMenuProps) {
  const { healthPoints, id, name, alive } = creature;
  const {
    addHitPointsToCreature,
    addTemporaryHealthToCreature,
    killCreature,
    stabilizeCreature,
    showCreatureHitPoints,
    hideCreatureHitPoints,
  } = creatureManagement;
  return (
    <div className="creature-toolbar--grid creature-toolbar--entrance">
      <TemporaryHitPointsTool
        name={name}
        id={id}
        healthPoints={healthPoints}
        addTemporaryHealthToCreature={addTemporaryHealthToCreature}
      />
      <MaxHitPointsTool name={name} id={id} addHitPointsToCreature={addHitPointsToCreature} />
      <div className="creature-tool-menu--buttons">
        <button
          type="button"
          className="creature-toolbar-button"
          aria-pressed={!alive}
          onClick={() => (alive ? killCreature(id) : stabilizeCreature(id))}
        >
          {alive ? <HeartCrack {...iconProps} /> : <HeartPulse {...iconProps} />}
          {alive ? 'Down' : 'Stabilize'}
        </button>
        {!controller && (
          <ShowHitPointsTool
            creature={creature}
            showCreatureHitPoints={showCreatureHitPoints}
            hideCreatureHitPoints={hideCreatureHitPoints}
          />
        )}
      </div>
    </div>
  );
}
