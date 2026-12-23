import { useLayoutEffect, useRef, useState, type FocusEvent, type Ref } from 'react';
import CreatureWrapper from '../creature/CreatureWrapper';
import UnselectedCreature from '../creature/UnselectedCreature';
import TurnList, { type TurnListHandle } from './TurnList';
import { focusInitiative, focusStartButton } from './initiativeFocus';
import type { LegendaryCue } from '../../state/LegendaryManager';
import { getTurnKey, type TurnPosition } from '../../state/turnPositions';
import { missingInitiative, tiePosition } from '../../state/InitiativeEntry';
import { pendingRecharges } from '../../state/RechargeManager';
import type { Creature, RechargePrompt } from '../../domain/types';
import type { CreatureManagement } from '../app/creatureManagement';

// Keyboard focus, not the focus a mouse press gives.
function isKeyboardFocus(element: Element) {
  try {
    return element.matches(':focus-visible');
  } catch {
    return false;
  }
}

/** The Dungeon Master's Creatures: every card with its tools, or a list to select from. */
export default function DungeonMasterCreatures({
  creatures,
  activeCreatureId,
  turnPositions,
  focusedCreature,
  round,
  secondsElapsed,
  selectedCreatureCount,
  shownAtLoad,
  rechargePrompts,
  legendaryCue,
  creatureManagement,
  ref,
}: {
  creatures: Creature[];
  activeCreatureId: number | null;
  turnPositions: Record<number, TurnPosition>;
  focusedCreature?: number | null;
  round: number;
  secondsElapsed: number;
  selectedCreatureCount: number;
  /** The Creatures shown when the page loaded: any other card grows in. */
  shownAtLoad: Set<number>;
  /** Recharges asking for a roll this turn. */
  rechargePrompts?: RechargePrompt[];
  /** Legendary Action cues: whose turn it is, and the Creatures cued. */
  legendaryCue?: LegendaryCue | null;
  creatureManagement: CreatureManagement;
  ref?: Ref<TurnListHandle>;
}) {
  const turnKey = getTurnKey(round, activeCreatureId);
  const selecting = selectedCreatureCount > 0;

  // The card commits its initiative synchronously, then asks where focus goes:
  // read the list as it is now, re-sorted.
  const latestCreatures = useRef(creatures);
  useLayoutEffect(() => {
    latestCreatures.current = creatures;
  });
  const onInitiativeEntered = () => {
    const [next] = missingInitiative(latestCreatures.current);
    if (next) focusInitiative(next.id);
    else focusStartButton();
  };

  // The card last clicked or reached by keyboard shows its toolbar. It changes
  // on click, never on mousedown: folding the old card's toolbar mid-press
  // would move the card under the pointer and lose the click.
  const [currentId, setCurrentId] = useState<number | null>(null);
  const cardEvents = (id: number) => ({
    onClick: () => setCurrentId(id),
    onFocus: (e: FocusEvent) => {
      if (isKeyboardFocus(e.target)) setCurrentId(id);
    },
  });

  return (
    <TurnList
      ref={ref}
      creatures={creatures}
      activeCreatureId={activeCreatureId}
      positions={turnPositions}
      turnKey={turnKey}
      selecting={selecting}
      isNew={(id) => !shownAtLoad.has(id)}
      rowEvents={({ id, selected }) => (selecting && !selected ? {} : cardEvents(id))}
    >
      {({ creature, index, active, banner }) =>
        selecting && !creature.selected ? (
          <UnselectedCreature
            creature={creature}
            active={active}
            creatureManagement={creatureManagement}
            focused={focusedCreature === index}
          />
        ) : (
          <>
            {banner}
            <CreatureWrapper
              creature={creature}
              selectedCreatures={selecting}
              first={index === 0}
              active={active}
              focused={focusedCreature === index}
              current={currentId === creature.id}
              tie={tiePosition(creatures, creature.id)}
              onInitiativeEntered={onInitiativeEntered}
              round={round}
              turn={turnKey}
              secondsElapsed={secondsElapsed}
              recharges={pendingRecharges({ rechargePrompts }, creature)}
              legendaryCueTurnOf={
                legendaryCue?.creatureIds.includes(creature.id) ? legendaryCue.turnOf : undefined
              }
              creatureManagement={creatureManagement}
            />
          </>
        )
      }
    </TurnList>
  );
}
