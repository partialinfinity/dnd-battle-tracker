import type { LegendaryCue } from '../../state/LegendaryManager';
import { useState } from 'react';
import Footer from '../page/footer/Footer';
import { addCreature } from '../../state/CreatureListManager';
import AddCreature from '../page/create-creature-form/AddCreature';
import DungeonMasterCreatures from '../page/DungeonMasterCreatures';
import type { TurnListHandle } from '../page/TurnList';
import type { Creature, RechargePrompt } from '../../domain/types';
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
  rechargePrompts,
  legendaryCue,
  focusedCreature,
  round,
  secondsElapsed,
  creatureManagement,
  selectedCreatureCount,
  rollTheRest,
}: {
  updateBattle: UpdateBattle;
  creaturesRef: React.Ref<TurnListHandle>;
  creatures: Creature[];
  activeCreatureId: number | null;
  turnPositions: Record<number, TurnPosition>;
  rechargePrompts?: RechargePrompt[];
  legendaryCue?: LegendaryCue | null;
  focusedCreature?: number | null;
  round: number;
  secondsElapsed: number;
  creatureManagement: CreatureManagement;
  selectedCreatureCount: number;
  rollTheRest: () => void;
}) {
  // Cards there when the page loads are shown at once; new ones grow in.
  const [shownAtLoad] = useState(() => new Set(creatures.map(({ id }) => id)));
  return (
    <>
      <main className="main">
        <AddCreature round={round} createCreature={updateBattle(addCreature)} />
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
          <DungeonMasterCreatures
            ref={creaturesRef}
            creatures={creatures}
            activeCreatureId={activeCreatureId}
            turnPositions={turnPositions}
            rechargePrompts={rechargePrompts}
            legendaryCue={legendaryCue}
            focusedCreature={focusedCreature}
            round={round}
            secondsElapsed={secondsElapsed}
            creatureManagement={creatureManagement}
            selectedCreatureCount={selectedCreatureCount}
            shownAtLoad={shownAtLoad}
          />
        )}
      </main>
      <Footer />
    </>
  );
}
