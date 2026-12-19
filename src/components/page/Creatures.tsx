import type { LegendaryCue } from '../../state/LegendaryManager';
import React, {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type ForwardedRef,
} from 'react';
import { Play } from 'lucide-react';
import PlayerCard from '../player/PlayerCard';
import ControlRibbon from '../player/ControlRibbon';
import type { ControllerMode } from '../player/controllerMode';
import CreatureWrapper, { type CreatureListProps } from '../creature/CreatureWrapper';
import UnselectedCreature from '../creature/UnselectedCreature';
import { getTurnPositionsByOrder, type TurnPosition } from '../../state/turnPositions';
import { missingInitiative, tiePosition } from '../../state/InitiativeEntry';
import { focusInitiative, focusStartButton } from './initiativeFocus';
import { pendingRecharges } from '../../state/RechargeManager';
import type { Creature, DisplayedCreature, RechargePrompt } from '../../domain/types';

/** What a creature list's ref gives: scrolling a Creature into view by its id. */
export type CreaturesHandle = { scrollToCreature: (id: number | null) => void };

type CreaturesProps = {
  creatures: DisplayedCreature[];
  activeCreatureId: number | null;
  /** Each Creature's place in the round; a Player Session goes by list order. */
  turnPositions?: Record<number, TurnPosition>;
  focusedCreature?: number | null;
  round: number;
  secondsElapsed: number;
  selectedCreatureCount?: number;
  /** The Creatures shown when the page loaded: any other card grows in. */
  shownAtLoad?: Set<number>;
  /** In a Player Session, the Creatures the Player Controls: each shows its full card. */
  controlled?: Set<number>;
  /** Recharges asking for a roll this turn: the Dungeon Master's all, a Controller's their own. */
  rechargePrompts?: RechargePrompt[];
  /** The Dungeon Master's Legendary Action cues: whose turn it is, and the Creatures cued. */
  legendaryCue?: LegendaryCue | null;
  /** How those cards act. */
  controllerMode?: ControllerMode;
} & CreatureListProps;

// Keyboard focus, not the focus a mouse press gives.
function isKeyboardFocus(element: Element) {
  try {
    return element.matches(':focus-visible');
  } catch {
    return false;
  }
}

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The rail's dot for one Creature, and Up next under the next one's. */
function TurnRail({ position }: { position: TurnPosition }) {
  return (
    <div className={`turn-rail turn-rail__${position}`} aria-hidden="true">
      <span className="turn-rail--dot" />
      {position === 'next' && (
        <span className="turn-rail--label">
          Up
          <br />
          next
        </span>
      )}
    </div>
  );
}

/** The band fused to the top of the Active Creature's card. */
function TurnBanner() {
  return (
    <div className="turn-banner" aria-hidden="true">
      <Play size={16} strokeWidth={1.75} fill="currentColor" aria-hidden="true" />
      <span className="turn-banner--now">Now</span>
      <span className="turn-banner--sub">their turn</span>
    </div>
  );
}

function Creatures(props: CreaturesProps, forwardedRef: ForwardedRef<CreaturesHandle>) {
  const {
    creatures,
    activeCreatureId,
    turnPositions,
    focusedCreature,
    round,
    secondsElapsed,
    selectedCreatureCount,
    shownAtLoad,
    controlled,
    controllerMode,
    rechargePrompts,
    legendaryCue,
  } = props;
  const rowClass = (id: number) =>
    shownAtLoad && !shownAtLoad.has(id)
      ? 'creature-scroll-effect creature-scroll-effect__new'
      : 'creature-scroll-effect';
  const refs = creatures.reduce<Record<number, React.RefObject<HTMLDivElement | null>>>(
    (acc, value) => {
      acc[value.id] = React.createRef();
      return acc;
    },
    {},
  );
  const listRef = useRef<HTMLDivElement>(null);
  // The card commits its initiative synchronously, then asks where focus goes:
  // read the list as it is now, re-sorted.
  const latestCreatures = useRef(creatures);
  useLayoutEffect(() => {
    latestCreatures.current = creatures;
  });
  const onInitiativeEntered = () => {
    const [next] = missingInitiative(latestCreatures.current as Creature[]);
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
  const markerRef = useRef<HTMLSpanElement>(null);
  const positions =
    turnPositions ??
    getTurnPositionsByOrder(
      creatures.map(({ id }) => id),
      activeCreatureId,
    );

  useImperativeHandle(
    forwardedRef,
    () => ({
      scrollToCreature: (value) => {
        const element = value === null ? null : refs[value]?.current;
        if (element) {
          element.scrollIntoView({
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
            block: 'center',
          });
        }
      },
    }),
    [refs],
  );

  // The active marker sits level with the Active Creature's banner. When the
  // turn moves on it travels there; under reduced motion it jumps and fades in.
  const turnKey = `${round}:${activeCreatureId}`;
  const placedTurn = useRef<string | null>(null);
  useLayoutEffect(() => {
    const marker = markerRef.current;
    const list = listRef.current;
    if (!marker || !list) {
      placedTurn.current = null;
      return undefined;
    }
    const place = (instant: boolean) => {
      const banner = list.querySelector<HTMLElement>('.turn-banner');
      // An unselected Active Creature, while some are selected, has no banner.
      marker.hidden = !banner;
      if (!banner) return;
      const bannerBox = banner.getBoundingClientRect();
      const y = bannerBox.top + bannerBox.height / 2 - list.getBoundingClientRect().top;
      if (instant) marker.style.transition = 'none';
      marker.style.transform = `translateY(${y}px)`;
      if (instant) {
        // Commit the jump before the transition comes back.
        void marker.offsetHeight;
        marker.style.transition = '';
      }
    };
    const firstPlacement = placedTurn.current === null;
    const turnChanged = placedTurn.current !== turnKey;
    const reduced = prefersReducedMotion();
    place(firstPlacement || reduced);
    if (turnChanged && !firstPlacement && reduced) {
      marker.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
    }
    placedTurn.current = turnKey;

    if (typeof ResizeObserver !== 'function') return undefined;
    const observer = new ResizeObserver(() => place(prefersReducedMotion()));
    observer.observe(list);
    return () => observer.disconnect();
  });

  const selectedCreatures = (selectedCreatureCount ?? 0) > 0;
  const hasActive = activeCreatureId !== null && positions[activeCreatureId] === 'active';

  const listClass = selectedCreatures ? 'creature-list creature-list__selecting' : 'creature-list';

  return (
    <div className={listClass} ref={listRef}>
      {hasActive && <span className="turn-rail--marker" ref={markerRef} aria-hidden="true" />}
      {creatures.map((creature, i) => {
        const { id, selected } = creature;
        const active = activeCreatureId === id;
        const focused = focusedCreature === i;
        const position = positions[id] ?? 'todo';

        // A Player Session never has selected Creatures.
        if (selectedCreatures && !selected && !props.playerSession) {
          return (
            <div className={rowClass(id)} key={id} ref={refs[id]} data-turn={position}>
              <TurnRail position={position} />
              <UnselectedCreature
                creature={creature as Creature}
                active={active}
                creatureManagement={props.creatureManagement}
                focused={focused}
              />
            </div>
          );
        }

        return (
          // The row only notes which card the Dungeon Master is working on.
          <div
            className={rowClass(id)}
            key={id}
            ref={refs[id]}
            data-turn={position}
            {...(props.playerSession ? {} : cardEvents(id))}
          >
            <TurnRail position={position} />
            {position === 'active' && <TurnBanner key={`${round}:${id}`} />}
            {props.playerSession && controlled?.has(id) && (
              <CreatureWrapper
                creature={creature}
                ribbon={
                  <ControlRibbon
                    creature={creature}
                    pending={controllerMode?.pending.get(id)}
                    away={controllerMode?.away}
                  />
                }
                controller={controllerMode}
                // Their tools are always out, as on the Dungeon Master's current card.
                current
                selectedCreatures={false}
                first={i === 0}
                active={active}
                focused={false}
                round={round}
                turn={turnKey}
                secondsElapsed={secondsElapsed}
                recharges={pendingRecharges({ rechargePrompts }, creature)}
                playerSession
              />
            )}
            {props.playerSession && !controlled?.has(id) && (
              <PlayerCard
                creature={creature}
                active={active}
                next={position === 'next'}
                first={i === 0}
              />
            )}
            {!props.playerSession && (
              <CreatureWrapper
                creature={creature}
                selectedCreatures={selectedCreatures}
                first={i === 0}
                active={active}
                focused={focused}
                current={currentId === id}
                tie={tiePosition(creatures as Creature[], id)}
                onInitiativeEntered={onInitiativeEntered}
                round={round}
                turn={turnKey}
                secondsElapsed={secondsElapsed}
                recharges={pendingRecharges({ rechargePrompts }, creature)}
                legendaryCueTurnOf={
                  legendaryCue?.creatureIds.includes(id) ? legendaryCue.turnOf : undefined
                }
                creatureManagement={props.creatureManagement}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default React.forwardRef(Creatures);
