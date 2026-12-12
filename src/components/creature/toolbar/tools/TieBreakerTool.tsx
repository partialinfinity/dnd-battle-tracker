import CreatureToolbarInput from './CreatureToolbarInput';
import CrossIcon from '../../../icons/CrossIcon';
import type { CreatureManagement } from '../../../app/creatureManagement';

export default function TieBreakerTool({
  active,
  name,
  id,
  addTieBreakerToCreature,
}: {
  active: boolean;
  name: string;
  id: number;
} & Pick<CreatureManagement, 'addTieBreakerToCreature'>) {
  return (
    <CreatureToolbarInput
      customClasses="creature-toolbar--last"
      integer
      ariaLabel={`add initiative to ${name}`}
      label="Tie Breaker"
      rightSubmit={(tieBreaker) => addTieBreakerToCreature(id, tieBreaker as number)}
      rightControls={{
        rightTitle: 'Add Tie Breaker',
        rightEnabled: !active,
        RightSubmitIcon: <CrossIcon />,
      }}
      inputId={`tie-breaker-${id}`}
    />
  );
}
