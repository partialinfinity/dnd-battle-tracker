import React, { useImperativeHandle, type ForwardedRef } from 'react';
import CreatureWrapper, { type CreatureListProps } from '../creature/CreatureWrapper';
import UnselectedCreature from '../creature/UnselectedCreature';
import type { Creature, DisplayedCreature } from '../../domain/types';
import { NowBar, TurnMarker, turnPosition } from '../../prototype-active/PrototypeActive';

/** What a creature list's ref gives: scrolling a Creature into view by its id. */
export type CreaturesHandle = { scrollToCreature: (id: number | null) => void };

type CreaturesProps = {
  creatures: DisplayedCreature[];
  activeCreatureId: number | null;
  errorCreatureId?: number | null;
  focusedCreature?: number | null;
  round: number;
  secondsElapsed: number;
  selectedCreatureCount?: number;
} & CreatureListProps;

function Creatures(props: CreaturesProps, forwardedRef: ForwardedRef<CreaturesHandle>) {
  const {
    creatures,
    activeCreatureId,
    errorCreatureId,
    focusedCreature,
    round,
    secondsElapsed,
    selectedCreatureCount,
  } = props;
  const refs = creatures.reduce<Record<number, React.RefObject<HTMLDivElement | null>>>(
    (acc, value) => {
      acc[value.id] = React.createRef();
      return acc;
    },
    {},
  );

  useImperativeHandle(
    forwardedRef,
    () => ({
      scrollToCreature: (value) => {
        const element = value === null ? null : refs[value]?.current;
        if (element) {
          element.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        }
      },
    }),
    [refs],
  );

  const selectedCreatures = (selectedCreatureCount ?? 0) > 0;

  // PROTOTYPE (active-creature): where each Creature sits relative to the turn.
  const activeIndex = creatures.findIndex(({ id }) => id === activeCreatureId);
  const nextCreature =
    activeIndex >= 0 && creatures.length > 1
      ? creatures[(activeIndex + 1) % creatures.length]
      : null;

  return (
    <div className="creature-list">
      <NowBar
        activeName={activeIndex >= 0 ? creatures[activeIndex].name : null}
        nextName={nextCreature?.name ?? null}
        round={round}
        onJump={() => {
          const element = activeCreatureId === null ? null : refs[activeCreatureId]?.current;
          element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
      />
      {creatures.map((creature, i) => {
        const { id, selected } = creature;
        const active = activeCreatureId === id;
        const hasError = errorCreatureId === id;
        const focused = focusedCreature === i;

        // A Player Session never has selected Creatures.
        if (selectedCreatures && !selected && !props.playerSession) {
          return (
            <UnselectedCreature
              key={id}
              creature={creature as Creature}
              active={active}
              creatureManagement={props.creatureManagement}
              focused={focused}
            />
          );
        }

        const position = turnPosition(i, activeIndex, creatures.length);
        return (
          <div className="creature-scroll-effect" key={id} ref={refs[id]} data-turn={position}>
            <TurnMarker position={position} distance={i - activeIndex} />
            <CreatureWrapper
              creature={creature}
              selectedCreatures={selectedCreatures}
              first={i === 0}
              active={active}
              hasError={hasError}
              focused={focused || hasError}
              round={round}
              secondsElapsed={secondsElapsed}
              {...(props.playerSession
                ? { playerSession: true as const }
                : { creatureManagement: props.creatureManagement })}
            />
          </div>
        );
      })}
    </div>
  );
}

export default React.forwardRef(Creatures);
