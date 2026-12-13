import type { ToolMenuProps } from '../toolbar';
import CreatureLocker from '../tools/CreatureLocker';
import CreatureSharer from '../tools/CreatureSharer';
import CreatureHitPointsSharer from '../tools/CreatureHitPointsSharer';
import CreatureRemover from '../tools/CreatureRemover';
import TieBreakerTool from '../tools/TieBreakerTool';

/** More (⋯): Lock, Shown to or Hidden from Players, HP shown or hidden, Remove. */
export function MoreToolMenu({ creature, creatureManagement, active }: ToolMenuProps) {
  const { name, id, selected } = creature;
  const {
    lockCreature,
    unlockCreature,
    shareCreature,
    unshareCreature,
    shareCreatureHitPoints,
    unshareCreatureHitPoints,
    removeCreature,
    addTieBreakerToCreature,
  } = creatureManagement;

  return (
    <div className="creature-toolbar--grid creature-toolbar--entrance">
      <div className="creature-tool-menu--buttons">
        <CreatureLocker
          creature={creature}
          lockCreature={lockCreature}
          unlockCreature={unlockCreature}
        />
        <CreatureSharer
          creature={creature}
          shareCreature={shareCreature}
          unshareCreature={unshareCreature}
          active={active}
        />
        <CreatureHitPointsSharer
          creature={creature}
          shareCreatureHitPoints={shareCreatureHitPoints}
          unshareCreatureHitPoints={unshareCreatureHitPoints}
        />
        <CreatureRemover
          creature={creature}
          removeCreature={removeCreature}
          disabled={active || selected}
        />
      </div>
      <TieBreakerTool
        active={active}
        name={name}
        id={id}
        addTieBreakerToCreature={addTieBreakerToCreature}
      />
    </div>
  );
}
