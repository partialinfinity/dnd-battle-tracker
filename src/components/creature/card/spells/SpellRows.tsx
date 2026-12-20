import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Crown, Info, Shield } from 'lucide-react';
import SpellPopover from './SpellPopover';
import { forMouse } from './forMouse';
import SpellDetails from './SpellDetails';
import { USED_AS, type UsedAs } from './SpellUseFields';
import {
  canTake,
  isAvailable,
  limitLabel,
  pipName,
  spellRows,
  type PipGroup,
} from '../../../../display/spellRows';
import { SPELL_LEVELS } from '../../../../domain/spellcasting';
import type {
  DisplayedCreature,
  LegendaryAction,
  LimitedUse,
  Spell,
} from '../../../../domain/types';
import type { CreatureManagement } from '../../../app/creatureManagement';
import { locateSpell, spellsOf, usesReaction } from '../../../../state/SpellsAndAbilitiesManager';
import { reactionOf } from '../../../../display/reaction';

/** What the rows change: through the state managers, or on a Controller's card by intents. */
export type SpellEdits = Pick<
  CreatureManagement,
  | 'addUsedSpellSlots'
  | 'addTotalSpellSlots'
  | 'setLimitedUseUsed'
  | 'addSpell'
  | 'addAbility'
  | 'changeSpell'
  | 'removeSpell'
  | 'undoRemoval'
  | 'addLegendaryAction'
  | 'changeLegendaryAction'
  | 'takeLegendaryAction'
  | 'takeBackLegendaryAction'
  | 'setLegendaryActionsUsed'
  | 'setLegendaryPool'
  | 'setLegendaryResistance'
  | 'setLegendaryResistanceUsed'
  | 'setReactionUsed'
>;

/** What the card last reported of its spells: Undo, when it can be undone; focus, to take the focus. */
export type SpellLine = { text: string; undo?: () => void; focus?: boolean };

/** A row on the card: the Dungeon Master's Legendary and Resistance, then the ways a spell is used. */
type Row = 'legendaryAction' | 'legendaryResistance' | UsedAs;

const ROW_LABEL: Record<Row, string> = {
  legendaryAction: 'Legendary',
  legendaryResistance: 'Resistance',
  ...USED_AS,
};

/** What is open: a spell's details, as a preview while the mouse rests on it. */
type Open = { kind: 'details'; spellId: number; preview?: boolean } | null;

/** How long the mouse rests on a spell before its details preview, and leaves before they go. */
const PREVIEW_DELAY = 400;
const PREVIEW_LINGER = 200;

const icon = { size: 14, strokeWidth: 2, 'aria-hidden': true } as const;

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;

/**
 * The card's rows (#166, #169): Legendary and Resistance in one purple block
 * for the Dungeon Master, then Slots, Limited and At will. A pill's name uses
 * the spell or takes the action; its ⓘ, or an at will spell's name, opens its
 * details. Dots, diamonds, crowns and shields use and restore. What they hold
 * is added from the toolbar's Spells & Abilities dialog (#221). Using one that
 * uses a Reaction, during another Creature's turn, marks the Reaction (#224).
 */
export default function SpellRows({
  creature,
  edits,
  showLegendary = false,
  cue,
  disabled = false,
  active = false,
  onLine,
}: {
  creature: DisplayedCreature;
  /** Absent where the rows can't be changed. */
  edits?: SpellEdits;
  /** The Dungeon Master's card: Legendary Actions and Resistance are theirs alone. */
  showLegendary?: boolean;
  /** Its Legendary Action cue, during another Creature's turn: whose, and Skip. */
  cue?: { turnOf: string; onSkip: () => void };
  /** Greyed out, with why: a Controller's card while the Dungeon Master is away. */
  disabled?: string | false;
  /** It is this Creature's turn: a Reaction spell used now marks nothing. */
  active?: boolean;
  onLine: (line: SpellLine | null) => void;
}) {
  const { id: creatureId, name, totalSpellSlots, usedSpellSlots } = creature;
  const entries = creature.spellsAndAbilities ?? [];
  const rows = spellRows(creature);
  const [open, setOpen] = useState<Open>(null);
  const anchor = useRef<HTMLElement | null>(null);
  const group = useRef<HTMLDivElement>(null);
  const live = !!edits && !disabled;

  // Focus lost with a pop-up's form goes back to its button, while it is there.
  // Hovering with a mouse previews a spell's details, taking no focus.
  const hover = useRef<ReturnType<typeof setTimeout>>(undefined);
  const previewing = open?.kind === 'details' && !!open.preview;
  const wasPreview = useRef(false);
  useEffect(() => () => clearTimeout(hover.current), []);

  useEffect(() => {
    const preview = wasPreview.current;
    wasPreview.current = previewing;
    if (open || preview || document.activeElement !== document.body) return;
    if (anchor.current?.isConnected) anchor.current.focus();
  }, [open, previewing]);

  const shown: Record<Row, boolean> = {
    legendaryAction: showLegendary && rows.legendary.actions.length > 0,
    legendaryResistance: showLegendary && !!rows.resistance,
    slots: rows.slotLevels.length + rows.unlevelled.length > 0,
    limitedUse: rows.limited.length > 0,
    atWill: rows.atWill.length > 0,
  };
  if (!Object.values(shown).some(Boolean) && !open) return null;

  const openFrom = (target: HTMLElement, next: Open) => {
    anchor.current = target;
    setOpen(next);
  };
  const close = () => setOpen(null);

  const hoverOn = (target: HTMLElement, spellId: number) => {
    clearTimeout(hover.current);
    if (open && !previewing) return;
    hover.current = setTimeout(
      () => openFrom(target, { kind: 'details', spellId, preview: true }),
      open ? 0 : PREVIEW_DELAY,
    );
  };
  const hoverOff = () => {
    clearTimeout(hover.current);
    if (previewing) hover.current = setTimeout(close, PREVIEW_LINGER);
  };

  /**
   * A spell used by its pill, during another Creature's turn, that uses a
   * Reaction: its Reaction is marked, and the use's line and Undo say so.
   */
  const spend = (text: string, spell: Spell | undefined, undoUse: () => void) => {
    if (!edits) return;
    const located = spell && locateSpell(entries, spell.id);
    const reacts =
      !!located &&
      !active &&
      reactionOf(creature).state === 'available' &&
      usesReaction(located.entry, located.spell);
    if (!reacts) {
      onLine({ text, undo: undoUse });
      return;
    }
    edits.setReactionUsed(creatureId, true);
    onLine({
      text: `${text} · Reaction used`,
      undo: () => {
        undoUse();
        edits.setReactionUsed(creatureId, false);
      },
    });
  };

  const spendSlot = (level: (typeof SPELL_LEVELS)[number], spell?: Spell) => {
    const total = totalSpellSlots?.[level] ?? 0;
    const used = Math.min(usedSpellSlots?.[level] ?? 0, total);
    if (!edits || used >= total) return;
    edits.addUsedSpellSlots(creatureId, level, used + 1);
    const text = `Used a ${level}-level slot${spell ? `: ${spell.name}` : ''}`;
    spend(text, spell, () => edits.addUsedSpellSlots(creatureId, level, used));
  };
  const spendLimitedUse = (entry: LimitedUse, spell?: Spell) => {
    if (!edits || entry.used >= entry.total) return;
    edits.setLimitedUseUsed(creatureId, entry.id, entry.used + 1);
    const text = `Used ${spell?.name ?? entry.name}`;
    spend(text, spell, () => edits.setLimitedUseUsed(creatureId, entry.id, entry.used));
  };

  const { pool, actions } = rows.legendary;
  /** Takes a Legendary Action; one marked this turn is taken back. */
  const takeAction = (action: LegendaryAction) => {
    if (!edits || !pool) return;
    edits.takeLegendaryAction(creatureId, action.id);
    if (action.oncePerTurn && action.usedThisTurn) {
      onLine({ text: `Took back ${action.name}` });
      return;
    }
    const before = pool.used;
    onLine({
      text: `Took ${action.name}: ${plural(action.cost, 'Legendary Action')}`,
      undo: () =>
        action.oncePerTurn
          ? edits.takeBackLegendaryAction(creatureId, action.id)
          : edits.setLegendaryActionsUsed(creatureId, before),
    });
  };

  const setCounterUsed = (pips: PipGroup, used: number) => {
    if (!edits) return;
    if (pips.kind === 'slot') edits.addUsedSpellSlots(creatureId, pips.key, used);
    else if (pips.kind === 'limitedUse') edits.setLimitedUseUsed(creatureId, pips.key, used);
    else if (pips.kind === 'legendaryActions') edits.setLegendaryActionsUsed(creatureId, used);
    else edits.setLegendaryResistanceUsed(creatureId, used);
  };

  const tapPip = (pips: PipGroup, index: number) => {
    if (!live) return;
    if (!isAvailable(pips, index)) {
      setCounterUsed(pips, pips.used - 1);
      onLine(null);
      return;
    }
    if (pips.kind === 'slot') spendSlot(pips.key);
    else if (pips.kind === 'limitedUse') {
      spendLimitedUse(entries.find(({ id }) => id === pips.key) as LimitedUse);
    } else {
      setCounterUsed(pips, pips.used + 1);
      onLine({ text: `Used a ${pips.label}`, undo: () => setCounterUsed(pips, pips.used) });
    }
  };

  const pipIcon = (pips: PipGroup) => {
    if (pips.kind === 'legendaryActions') return <Crown {...icon} />;
    if (pips.kind === 'legendaryResistance') return <Shield {...icon} />;
    return null;
  };

  const pipButtons = (pips: PipGroup) => (
    <span className={`spell-pips spell-pips__${pips.kind}`}>
      {Array.from({ length: pips.total }, (_, i) => {
        const available = isAvailable(pips, i);
        const className = `spell-pip${available ? ' spell-pip__available' : ''}`;
        if (!edits) {
          return (
            <span key={i} className={className} aria-hidden="true">
              {pipIcon(pips)}
            </span>
          );
        }
        return (
          <button
            key={i}
            type="button"
            className={className}
            aria-label={pipName(pips, i)}
            title={disabled || (available ? 'Use' : 'Restore')}
            aria-disabled={disabled ? 'true' : undefined}
            onClick={() => tapPip(pips, i)}
          >
            {pipIcon(pips)}
          </button>
        );
      })}
      {!edits && (
        <span className="visually-hidden">
          {pips.total - pips.used} of {pips.total} available
        </span>
      )}
    </span>
  );

  const detailsButton = (spell: Spell, className: string, content: ReactNode, label = true) => {
    const isOpen = open?.kind === 'details' && open.spellId === spell.id;
    return (
      <button
        type="button"
        className={className}
        aria-label={`${spell.name} details`}
        title={label ? 'Details' : undefined}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={(e) => {
          clearTimeout(hover.current);
          openFrom(e.currentTarget, { kind: 'details', spellId: spell.id });
        }}
        onPointerEnter={(e) => forMouse(() => hoverOn(e.currentTarget, spell.id))(e)}
        onPointerLeave={(e) => forMouse(hoverOff)(e)}
      >
        {content}
      </button>
    );
  };

  /** A spell that spends: its name uses it, and ⓘ opens its details. */
  const pill = (spell: Spell, expended: boolean, use: () => void) => (
    <span key={spell.id} className={`spell-pill${expended ? ' spell-pill__expended' : ''}`}>
      <button
        type="button"
        className="spell-pill--use"
        aria-label={`Use ${spell.name}`}
        title={disabled || (expended ? 'None left' : 'Use')}
        aria-disabled={expended || !live ? 'true' : undefined}
        onClick={() => live && !expended && use()}
      >
        {spell.name}
      </button>
      {detailsButton(spell, 'spell-pill--info', <Info {...icon} />)}
    </span>
  );

  /**
   * A Legendary Action: its name and cost take it. Taken "once until its next
   * turn", it is hatched, and taking it again takes it back.
   */
  const actionPill = (action: LegendaryAction) => {
    const located = locateSpell(entries, action.id);
    const marked = action.oncePerTurn && !!action.usedThisTurn;
    const expended = !marked && !canTake(action, pool);
    const modifier = marked ? ' spell-pill__marked' : expended ? ' spell-pill__expended' : '';
    const title = marked ? 'Taken this turn: take it back' : expended ? 'Not enough left' : 'Take';
    return (
      <span key={action.id} className={`spell-pill spell-pill__legendary${modifier}`}>
        <button
          type="button"
          className="spell-pill--use"
          aria-label={`${marked ? 'Take back' : 'Take'} ${action.name}, costs ${action.cost}`}
          aria-pressed={action.oncePerTurn ? marked : undefined}
          title={disabled || title}
          aria-disabled={expended || !live ? 'true' : undefined}
          onClick={() => live && !expended && takeAction(action)}
        >
          {action.name}
        </button>
        {/* Beside the name, so the button's visible text stays within its label. */}
        <span className="spell-pill--cost" aria-hidden="true">
          {action.cost}
        </span>
        {located && detailsButton(located.spell, 'spell-pill--info', <Info {...icon} />)}
      </span>
    );
  };

  /** A spell with nothing to spend from its name: the name opens its details. */
  const namePill = (spell: Spell, muted: boolean) => (
    <span key={spell.id} className={`spell-pill${muted ? ' spell-pill__muted' : ''}`}>
      {detailsButton(spell, 'spell-pill--name', spell.name, false)}
    </span>
  );

  const row = (target: Row, children: ReactNode) => (
    <div role="group" aria-label={ROW_LABEL[target]} className="spell-row" key={target}>
      <div className="spell-row--label">
        <span aria-hidden="true">{ROW_LABEL[target]}</span>
      </div>
      <div className="spell-row--body">{children}</div>
    </div>
  );

  const slotSpellExpended = (level: (typeof SPELL_LEVELS)[number]) =>
    (usedSpellSlots?.[level] ?? 0) >= (totalSpellSlots?.[level] ?? 0);

  const details = open?.kind === 'details' ? locateSpell(entries, open.spellId) : null;
  const legendaryShown = shown.legendaryAction || shown.legendaryResistance;

  return (
    <div role="group" aria-label={`${name} spells`} className="spell-rows" ref={group}>
      {legendaryShown && (
        <div className={`spell-legendary${cue ? ' spell-legendary__cued' : ''}`}>
          {cue && (
            <div className="spell-legendary--cue" role="group" aria-label="Legendary Action cue">
              <span>When {cue.turnOf}&rsquo;s turn ends: Legendary Action?</span>
              <button
                type="button"
                className="spell-legendary--skip"
                onClick={() => {
                  cue.onSkip();
                  // Skip goes with the cue: the focus goes to the first Legendary
                  // Action, or else the card's Spells & Abilities button.
                  requestAnimationFrame(() => {
                    const block = group.current?.querySelector('.spell-legendary');
                    const card = group.current?.closest('.creature-wrapper');
                    const target =
                      block?.querySelector<HTMLElement>('.spell-pill--use') ??
                      card?.querySelector<HTMLElement>('[data-tool="spells"]');
                    target?.focus();
                  });
                }}
              >
                Skip
              </button>
            </div>
          )}
          {shown.legendaryAction &&
            row(
              'legendaryAction',
              <>
                {pool && pipButtons(pool)}
                {actions.map(actionPill)}
              </>,
            )}
          {shown.legendaryResistance &&
            row('legendaryResistance', rows.resistance && pipButtons(rows.resistance))}
        </div>
      )}
      {shown.slots &&
        row(
          'slots',
          <>
            {rows.slotLevels.map(({ pips, spells }) => (
              <div className="spell-level" key={pips.key}>
                <span className="spell-level--label" aria-hidden={edits ? true : undefined}>
                  {pips.label}
                </span>
                {pipButtons(pips)}
                {spells.map((spell) =>
                  pill(spell, slotSpellExpended(pips.key), () => spendSlot(pips.key, spell)),
                )}
              </div>
            ))}
            {rows.unlevelled.length > 0 && (
              <div className="spell-level spell-level__none">
                {rows.unlevelled.map((spell) => namePill(spell, false))}
              </div>
            )}
          </>,
        )}
      {shown.limitedUse &&
        row(
          'limitedUse',
          rows.limited.map(({ entry, pips }) => (
            <div className="spell-limited" key={entry.id}>
              {spellsOf(entry).map((spell) =>
                pill(spell, entry.used >= entry.total, () => spendLimitedUse(entry, spell)),
              )}
              <span className="spell-limited--limit">{limitLabel(entry.limit, entry.total)}</span>
              {pipButtons(pips)}
            </div>
          )),
        )}
      {shown.atWill &&
        row(
          'atWill',
          rows.atWill.map((spell) => namePill(spell, true)),
        )}
      {details && (
        <SpellPopover
          key={details.spell.id}
          title={details.spell.name}
          anchorRef={anchor}
          onClose={close}
          preview={previewing}
          onPointerEnter={() => previewing && clearTimeout(hover.current)}
          onPointerLeave={hoverOff}
        >
          <SpellDetails
            inEntry={details}
            disabled={disabled}
            onChange={
              edits &&
              ((change) => {
                edits.changeSpell(creatureId, details.spell.id, change);
                close();
              })
            }
            onChangeLegendary={
              edits &&
              ((change) => {
                edits.changeLegendaryAction(creatureId, details.spell.id, change);
                close();
              })
            }
            onRemove={
              edits &&
              (() => {
                const { spell } = details;
                edits.removeSpell(creatureId, spell.id);
                onLine({
                  text: `Removed ${spell.name}`,
                  undo: () => edits.undoRemoval(creatureId, spell.id),
                  focus: true,
                });
                close();
              })
            }
          />
        </SpellPopover>
      )}
    </div>
  );
}
