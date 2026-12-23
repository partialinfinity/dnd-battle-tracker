import type { ReactNode } from 'react';
import { Info } from 'lucide-react';
import type { DetailsButtonProps } from './useSpellPreview';
import { canTake, type PipGroup } from '../../../../display/spellRows';
import type { LegendaryAction, Spell } from '../../../../domain/types';

/** The props of the button that opens a spell's details, by the spell's id. */
export type DetailsButton = (spellId: number) => DetailsButtonProps;

function InfoButton({ spell, detailsButton }: { spell: Spell; detailsButton: DetailsButton }) {
  return (
    <button
      type="button"
      className="spell-pill--info"
      aria-label={`${spell.name} details`}
      title="Details"
      {...detailsButton(spell.id)}
    >
      <Info size={14} strokeWidth={2} aria-hidden />
    </button>
  );
}

/** A pill whose name does something, unless it is expended or the card can't be changed. */
function UsePill({
  name,
  label,
  title,
  modifier,
  pressed,
  blocked,
  onUse,
  children,
}: {
  name: string;
  label: string;
  title: string;
  modifier: string;
  pressed?: boolean;
  blocked: boolean;
  onUse: () => void;
  children: ReactNode;
}) {
  return (
    <span className={`spell-pill${modifier}`}>
      <button
        type="button"
        className="spell-pill--use"
        aria-label={label}
        aria-pressed={pressed}
        title={title}
        aria-disabled={blocked ? 'true' : undefined}
        onClick={() => !blocked && onUse()}
      >
        {name}
      </button>
      {children}
    </span>
  );
}

type PillProps = {
  /** The card can be changed: it has edits, and isn't greyed out. */
  live: boolean;
  /** Greyed out, with why. */
  disabled: string | false;
  detailsButton: DetailsButton;
};

/** A spell that spends: its name uses it, and ⓘ opens its details. */
export function SpellPill({
  spell,
  expended,
  onUse,
  live,
  disabled,
  detailsButton,
}: PillProps & { spell: Spell; expended: boolean; onUse: () => void }) {
  return (
    <UsePill
      name={spell.name}
      label={`Use ${spell.name}`}
      title={disabled || (expended ? 'None left' : 'Use')}
      modifier={expended ? ' spell-pill__expended' : ''}
      blocked={expended || !live}
      onUse={onUse}
    >
      <InfoButton spell={spell} detailsButton={detailsButton} />
    </UsePill>
  );
}

/**
 * A Legendary Action: its name and cost take it. Taken "once until its next
 * turn", it is hatched, and taking it again takes it back.
 */
export function LegendaryActionPill({
  action,
  spell,
  pool,
  onTake,
  live,
  disabled,
  detailsButton,
}: PillProps & {
  action: LegendaryAction;
  /** What its details show. */
  spell?: Spell;
  pool: PipGroup | null;
  onTake: () => void;
}) {
  const marked = action.oncePerTurn && !!action.usedThisTurn;
  const expended = !marked && !canTake(action, pool);
  const state = marked ? ' spell-pill__marked' : expended ? ' spell-pill__expended' : '';
  const title = marked ? 'Taken this turn: take it back' : expended ? 'Not enough left' : 'Take';
  return (
    <UsePill
      name={action.name}
      label={`${marked ? 'Take back' : 'Take'} ${action.name}, costs ${action.cost}`}
      title={disabled || title}
      modifier={` spell-pill__legendary${state}`}
      pressed={action.oncePerTurn ? marked : undefined}
      blocked={expended || !live}
      onUse={onTake}
    >
      {/* Beside the name, so the button's visible text stays within its label. */}
      <span className="spell-pill--cost" aria-hidden="true">
        {action.cost}
      </span>
      {spell && <InfoButton spell={spell} detailsButton={detailsButton} />}
    </UsePill>
  );
}

/** A spell with nothing to spend from its name: the name opens its details. */
export function DetailsPill({
  spell,
  muted = false,
  detailsButton,
}: {
  spell: Spell;
  muted?: boolean;
  detailsButton: DetailsButton;
}) {
  return (
    <span className={`spell-pill${muted ? ' spell-pill__muted' : ''}`}>
      <button
        type="button"
        className="spell-pill--name"
        aria-label={`${spell.name} details`}
        {...detailsButton(spell.id)}
      >
        {spell.name}
      </button>
    </span>
  );
}
