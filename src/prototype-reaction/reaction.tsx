// PROTOTYPE (#217), throwaway: tracking a Creature's Reaction, three ways (?variant=).
//   A: a chip in the card header, beside AC and Init.
//   B: a row in the card rows, with one pip.
//   C: a toolbar toggle; the card shows a chip only when there is no Reaction.
// ?shield=no stops a Reaction spell marking it; ?previous=leave stops Previous
// turn restoring the mark that the turn's start cleared.
import { X, Zap, ZapOff } from 'lucide-react';
import { usePrototype } from '../prototype-card-rows/store';
import type { Battle, DisplayedCreature } from '../domain/types';

/** Kept on the Creature itself, in memory only, so the card redraws. */
type Marked = { protoReactionUsed?: boolean; protoClearedOnTurn?: string };

const INCAPACITATING = ['Incapacitated', 'Paralyzed', 'Petrified', 'Stunned', 'Unconscious'];
const REACTION_SPELLS = ['shield', 'counterspell', 'hellish-rebuke', 'feather-fall'];
export const isReactionSpell = (srdSpell?: string | null) =>
  !!srdSpell && REACTION_SPELLS.includes(srdSpell);

export type ReactionState = 'available' | 'used' | 'cant';

export function reactionOf(creature: DisplayedCreature) {
  const condition = creature.conditions.find(({ text }) =>
    INCAPACITATING.some((name) => text.startsWith(name)),
  );
  const why = !creature.alive ? 'Dead' : condition?.text;
  const used = !!(creature as Marked).protoReactionUsed;
  const state: ReactionState = why ? 'cant' : used ? 'used' : 'available';
  return { state, why };
}

let update: ((change: (battle: Battle) => Battle) => void) | null = null;
export const connect = (setState: typeof update) => {
  update = setState;
};

export function setReaction(id: number, used: boolean) {
  update?.((battle) => ({
    ...battle,
    creatures: battle.creatures.map((c) =>
      c.id === id ? { ...c, protoReactionUsed: used, protoClearedOnTurn: undefined } : c,
    ),
  }));
}

const turnKey = (battle: Battle) => `${battle.round}:${battle.turn}`;

/** The turn functions rebuild each Creature, dropping these fields: copy them across. */
const carried = (before: Battle, after: Battle) =>
  after.creatures.map((c) => {
    const { protoReactionUsed, protoClearedOnTurn } =
      (before.creatures.find(({ id }) => id === c.id) as Marked | undefined) ?? {};
    return { ...c, protoReactionUsed, protoClearedOnTurn };
  });

/** After Next turn: the Creature whose turn starts gets its Reaction back. */
export function startTurn(before: Battle, next: Battle): Battle {
  return {
    ...next,
    creatures: carried(before, next).map((c) =>
      c.id === next.turn && c.protoReactionUsed
        ? { ...c, protoReactionUsed: false, protoClearedOnTurn: turnKey(next) }
        : c,
    ),
  };
}

/** After Previous turn: the turn left behind never started, so its clearing is undone. */
export function backTurn(before: Battle, after: Battle): Battle {
  const creatures = carried(before, after);
  if (new URLSearchParams(window.location.search).get('previous') === 'leave') {
    return { ...after, creatures };
  }
  return {
    ...after,
    creatures: creatures.map((c) =>
      c.protoClearedOnTurn === turnKey(before)
        ? { ...c, protoReactionUsed: true, protoClearedOnTurn: undefined }
        : c,
    ),
  };
}

const describe = (state: ReactionState, why?: string) =>
  ({ available: 'Reaction available', used: 'Reaction used', cant: `Can't react: ${why}` })[state];

type Props = { creature: DisplayedCreature; disabled?: string | false };

function useReaction({ creature, disabled }: Props) {
  const { state, why } = reactionOf(creature);
  const blocked = !!disabled || state === 'cant';
  return {
    state,
    why,
    button: {
      type: 'button' as const,
      'aria-label': `${creature.name}: ${describe(state, why)}`,
      title:
        disabled ||
        (state === 'cant' ? describe(state, why) : state === 'used' ? 'Restore' : 'Mark used'),
      'aria-disabled': blocked ? ('true' as const) : undefined,
      onClick: () => !blocked && setReaction(creature.id, state === 'available'),
    },
  };
}

/** Variant A. */
export function HeaderChip(props: Props) {
  const { reaction } = usePrototype();
  const style =
    new URLSearchParams(window.location.search).get('chip') === 'quiet' ? 'quiet' : 'icon';
  const { state, button } = useReaction(props);
  if (reaction !== 'A') return null;
  return (
    <button
      {...button}
      className={`proto-react-chip proto-react-chip__${style} proto-react__${state}`}
    >
      {state === 'available' ? (
        <Zap size={16} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <ZapOff size={16} strokeWidth={1.75} aria-hidden="true" />
      )}
      {style === 'quiet' && <span>Reaction</span>}
    </button>
  );
}

/** Variant B: drawn by SpellRows, so it shares the rows' label column. */
export function ReactionRow(props: Props) {
  const { state, why, button } = useReaction(props);
  return (
    <div role="group" aria-label="Reaction" className="spell-row">
      <div className="spell-row--label">
        <span aria-hidden="true">Reaction</span>
      </div>
      <div className="spell-row--body">
        <span className="proto-react-line">
          <button {...button} className={`proto-react-pip proto-react__${state}`}>
            <Zap size={14} strokeWidth={2} aria-hidden="true" />
          </button>
          {state !== 'available' && <span>{state === 'used' ? 'Used' : why}</span>}
        </span>
      </div>
    </div>
  );
}

/** Variant C: the chip among the conditions. */
export function ReactionCondition({ creature, disabled }: Props) {
  const { reaction } = usePrototype();
  const { state, why } = reactionOf(creature);
  if (reaction !== 'C' || state === 'available') return null;
  return (
    <ul className="condition-chips" aria-label={`${creature.name} Reaction`}>
      <li className={`condition-chip proto-react-tag proto-react__${state}`}>
        <Zap size={13} strokeWidth={2} aria-hidden="true" />
        {state === 'used' ? 'Reaction used' : `Can't react (${why})`}
        {state === 'used' && (
          <button
            type="button"
            className="condition-chip--remove"
            aria-label={`Restore ${creature.name}'s Reaction`}
            aria-disabled={disabled ? 'true' : undefined}
            onClick={() => !disabled && setReaction(creature.id, false)}
          >
            <X size={13} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </li>
    </ul>
  );
}
