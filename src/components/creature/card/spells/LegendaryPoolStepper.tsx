import Stepper from './Stepper';
import { MAX_LIMITED_USES } from '../../../../domain/spellcasting';
import type { PipGroup } from '../../../../display/spellRows';

/** The Legendary Action pool's size, while the Creature has a Legendary Action. */
export default function LegendaryPoolStepper({
  pool,
  onSetPool,
}: {
  pool: PipGroup;
  onSetPool: (total: number) => void;
}) {
  return (
    <fieldset className="spell-slots">
      <legend>Legendary Action pool</legend>
      <Stepper
        label="Legendary Action pool size"
        shortLabel="Size"
        value={pool.total}
        min={1}
        max={MAX_LIMITED_USES}
        onChange={onSetPool}
      />
    </fieldset>
  );
}
