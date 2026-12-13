import Footer from '../page/footer/Footer';
import { addCreature } from '../../state/CreatureListManager';
import CreateCreatureForm from '../page/create-creature-form/CreateCreatureForm';
import Creatures, { type CreaturesHandle } from '../page/Creatures';
import type { Creature } from '../../domain/types';
import type { TurnPosition } from '../../state/turnPositions';
import type { CreatureManagement, UpdateBattle } from '../app/creatureManagement';
import Welcome from '../page/Welcome';
import InitiativeStrip from '../page/InitiativeStrip';
import { missingInitiative } from '../../state/InitiativeEntry';

export default function InitiativeView({
  updateBattle,
  creaturesRef,
  creatures,
  activeCreatureId,
  turnPositions,
  focusedCreature,
  round,
  secondsElapsed,
  creatureManagement,
  selectedCreatureCount,
  rollTheRest,
}: {
  updateBattle: UpdateBattle;
  creaturesRef: React.Ref<CreaturesHandle>;
  creatures: Creature[];
  activeCreatureId: number | null;
  turnPositions: Record<number, TurnPosition>;
  focusedCreature?: number | null;
  round: number;
  secondsElapsed: number;
  creatureManagement: CreatureManagement;
  selectedCreatureCount: number;
  rollTheRest: () => void;
}) {
  return (
    <>
      <main className="main">
        <CreateCreatureForm createCreature={updateBattle(addCreature)} />
        {creatures.length === 0 && <Welcome />}
        {creatures.length > 0 && round === 0 && (
          <InitiativeStrip
            set={creatures.length - missingInitiative(creatures).length}
            total={creatures.length}
            rollable={
              missingInitiative(creatures).filter(
                ({ initiativeModifier }) =>
                  initiativeModifier !== null && initiativeModifier !== undefined,
              ).length
            }
            onRollRest={rollTheRest}
          />
        )}
        {creatures.length > 0 && (
          <Creatures
            ref={creaturesRef}
            creatures={creatures}
            activeCreatureId={activeCreatureId}
            turnPositions={turnPositions}
            focusedCreature={focusedCreature}
            round={round}
            secondsElapsed={secondsElapsed}
            creatureManagement={creatureManagement}
            selectedCreatureCount={selectedCreatureCount}
          />
        )}
      </main>
      <Footer />
    </>
  );
}
