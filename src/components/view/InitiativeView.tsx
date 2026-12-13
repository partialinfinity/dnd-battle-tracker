import Footer from '../page/footer/Footer';
import { addCreature } from '../../state/CreatureListManager';
import CreateCreatureForm from '../page/create-creature-form/CreateCreatureForm';
import Creatures, { type CreaturesHandle } from '../page/Creatures';
import type { Creature } from '../../domain/types';
import type { TurnPosition } from '../../state/turnPositions';
import type { CreatureManagement, UpdateBattle } from '../app/creatureManagement';
import Welcome from '../page/Welcome';

export default function InitiativeView({
  updateBattle,
  creaturesRef,
  creatures,
  activeCreatureId,
  turnPositions,
  errorCreatureId,
  focusedCreature,
  round,
  secondsElapsed,
  creatureManagement,
  selectedCreatureCount,
}: {
  updateBattle: UpdateBattle;
  creaturesRef: React.Ref<CreaturesHandle>;
  creatures: Creature[];
  activeCreatureId: number | null;
  turnPositions: Record<number, TurnPosition>;
  errorCreatureId: number | null;
  focusedCreature?: number | null;
  round: number;
  secondsElapsed: number;
  creatureManagement: CreatureManagement;
  selectedCreatureCount: number;
}) {
  return (
    <>
      <main className="main">
        <CreateCreatureForm createCreature={updateBattle(addCreature)} />
        {creatures.length === 0 && <Welcome />}
        {creatures.length > 0 && (
          <Creatures
            ref={creaturesRef}
            creatures={creatures}
            activeCreatureId={activeCreatureId}
            turnPositions={turnPositions}
            errorCreatureId={errorCreatureId}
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
