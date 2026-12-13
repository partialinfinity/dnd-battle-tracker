import type { ToolMenuProps } from '../toolbar';
import CreatureLocker from '../tools/CreatureLocker';
import CreatureSharer from '../tools/CreatureSharer';
import CreatureHitPointsSharer from '../tools/CreatureHitPointsSharer';
import CreatureRemover from '../tools/CreatureRemover';
import AliasTool from '../tools/AliasTool';

/** More (⋯): the Alias, Lock, Shown to or Hidden from Players, HP shown or hidden, Remove. */
export function MoreToolMenu({ creature, creatureManagement, active }: ToolMenuProps) {
  const { selected, id, name, alias } = creature;
  const {
    lockCreature,
    unlockCreature,
    shareCreature,
    unshareCreature,
    shareCreatureHitPoints,
    unshareCreatureHitPoints,
    removeCreature,
    setAlias,
  } = creatureManagement;

  return (
    <div className="creature-toolbar--grid creature-toolbar--entrance">
      <AliasTool key={alias ?? ''} id={id} name={name} alias={alias} setAlias={setAlias} />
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
    </div>
  );
}
