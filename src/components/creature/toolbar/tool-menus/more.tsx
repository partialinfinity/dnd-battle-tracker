import type { ToolMenuProps } from '../toolbar';
import CreatureLocker from '../tools/CreatureLocker';
import ShowToPlayersTool from '../tools/ShowToPlayersTool';
import ShowHitPointsTool from '../tools/ShowHitPointsTool';
import CreatureRemover from '../tools/CreatureRemover';
import AliasTool from '../tools/AliasTool';
import { ControlMoreSlot } from '../../../../prototype-control/PrototypeControl';

/** More (⋯): the Alias, Lock, Shown to or Hidden from Players, HP shown or hidden, Remove. */
export function MoreToolMenu({ creature, creatureManagement, active }: ToolMenuProps) {
  const { selected, id, name, alias } = creature;
  const {
    lockCreature,
    unlockCreature,
    showCreature,
    hideCreature,
    showCreatureHitPoints,
    hideCreatureHitPoints,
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
        <ShowToPlayersTool
          creature={creature}
          showCreature={showCreature}
          hideCreature={hideCreature}
          active={active}
        />
        <ShowHitPointsTool
          creature={creature}
          showCreatureHitPoints={showCreatureHitPoints}
          hideCreatureHitPoints={hideCreatureHitPoints}
        />
        <CreatureRemover
          creature={creature}
          removeCreature={removeCreature}
          disabled={active || selected}
        />
      </div>
      <ControlMoreSlot creature={creature} />
    </div>
  );
}
