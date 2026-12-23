import { useImperativeHandle, useRef, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import { Play } from 'lucide-react';
import { prefersReducedMotion } from './prefersReducedMotion';
import useTurnMarker from './useTurnMarker';
import type { TurnPosition } from '../../state/turnPositions';
import type { DisplayedCreature } from '../../domain/types';

/** What the list's ref gives: scrolling a Creature into view by its id. */
export type TurnListHandle = { scrollToCreature: (id: number | null) => void };

/** One Creature's place in the list, as its card is drawn. */
export type TurnRow<C extends DisplayedCreature> = {
  creature: C;
  index: number;
  active: boolean;
  position: TurnPosition;
  /** The Active Creature's Now banner, for the top of its card: null for the others. */
  banner: ReactNode;
};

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

/**
 * The Creatures in turn order, beside the rail that shows whose turn it is.
 * What each row holds is the caller's: the Dungeon Master's cards, or a Player's.
 */
export default function TurnList<C extends DisplayedCreature>({
  creatures,
  activeCreatureId,
  positions,
  turnKey,
  selecting = false,
  isNew,
  rowEvents,
  children,
  ref,
}: {
  creatures: C[];
  activeCreatureId: number | null;
  /** Each Creature's place in the round. */
  positions: Record<number, TurnPosition>;
  /** Changes when the turn moves: the round and the Active Creature. */
  turnKey: string;
  /** Some Creatures are selected. */
  selecting?: boolean;
  /** Whether a Creature's card grows in. */
  isNew?: (id: number) => boolean;
  rowEvents?: (creature: C) => Pick<HTMLAttributes<HTMLElement>, 'onClick' | 'onFocus'>;
  children: (row: TurnRow<C>) => ReactNode;
  ref?: Ref<TurnListHandle>;
}) {
  const { listRef, markerRef } = useTurnMarker(turnKey);
  const rows = useRef(new Map<number, HTMLElement>());

  useImperativeHandle(
    ref,
    () => ({
      scrollToCreature: (id) => {
        if (id === null) return;
        rows.current.get(id)?.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'center',
        });
      },
    }),
    [],
  );

  const hasActive = activeCreatureId !== null && positions[activeCreatureId] === 'active';

  return (
    <div className={`creature-list${selecting ? ' creature-list__selecting' : ''}`} ref={listRef}>
      {hasActive && <span className="turn-rail--marker" ref={markerRef} aria-hidden="true" />}
      {creatures.map((creature, index) => {
        const { id } = creature;
        const position = positions[id] ?? 'todo';
        return (
          // The row only notes which card is being worked on.
          <div
            className={`creature-scroll-effect${isNew?.(id) ? ' creature-scroll-effect__new' : ''}`}
            key={id}
            ref={(element) => {
              if (!element) return undefined;
              const { current } = rows;
              current.set(id, element);
              return () => {
                current.delete(id);
              };
            }}
            data-turn={position}
            {...rowEvents?.(creature)}
          >
            <TurnRail position={position} />
            {children({
              creature,
              index,
              active: activeCreatureId === id,
              position,
              banner: position === 'active' ? <TurnBanner key={turnKey} /> : null,
            })}
          </div>
        );
      })}
    </div>
  );
}
