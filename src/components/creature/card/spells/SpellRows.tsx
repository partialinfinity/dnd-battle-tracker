import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { Crown, Info, Pencil, Plus, Shield } from 'lucide-react';
import SpellPopover from './SpellPopover';
import { forMouse } from './forMouse';
import AddSpellPanel from './AddSpellPanel';
import AddLegendaryPanel from './AddLegendaryPanel';
import SpellDetails from './SpellDetails';
import Stepper from './Stepper';
import { OPEN_EVENT, usePrototype } from '../../../../prototype-card-rows/store';
import {
  isReactionSpell,
  reactionOf,
  ReactionRow,
  setReaction,
} from '../../../../prototype-reaction/reaction';
import { USED_AS, type UsedAs } from './SpellUseFields';
import {
  canTake,
  hasSpellRows,
  isAvailable,
  limitLabel,
  pipName,
  spellRows,
  type PipGroup,
} from '../../../../display/spellRows';
import { MAX_LIMITED_USES, SPELL_LEVELS } from '../../../../domain/spellcasting';
import type {
  DisplayedCreature,
  LegendaryAction,
  LimitedUse,
  Spell,
} from '../../../../domain/types';
import type { CreatureManagement } from '../../../app/creatureManagement';
import { locateSpell, spellsOf } from '../../../../state/SpellsAndAbilitiesManager';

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

/**
 * What is open: a row's + panel, Legendary Resistance's count, or a spell's
 * details, as a preview while the mouse rests on it.
 */
type Open =
  | { kind: 'menu' }
  | { kind: 'add'; row: Exclude<Row, 'legendaryResistance'>; part?: 'slots' }
  | { kind: 'resistance' }
  | { kind: 'details'; spellId: number; preview?: boolean }
  | null;

/** How long the mouse rests on a spell before its details preview, and leaves before they go. */
const PREVIEW_DELAY = 400;
const PREVIEW_LINGER = 200;

const SPELL_ROWS: Row[] = ['slots', 'limitedUse', 'atWill'];
const LEGENDARY_ROWS: Row[] = ['legendaryAction', 'legendaryResistance'];
const icon = { size: 14, strokeWidth: 2, 'aria-hidden': true } as const;

/** What takes a row's focus: its +, or Legendary Resistance's pencil. */
const rowControlLabel = (row: Row) =>
  row === 'legendaryResistance' ? 'Change Legendary Resistance' : `Add to ${ROW_LABEL[row]}`;

// PROTOTYPE (#216): what each row is, for the Add menu and the tabs.
const ROW_HINT: Record<Row, string> = {
  legendaryAction: 'Legendary Actions and their pool',
  legendaryResistance: 'Turn a failed save into a success, per day',
  slots: 'Spell slots by level, and the spells cast from them',
  limitedUse: 'Spells or abilities with uses per day or rest, or a Recharge',
  atWill: 'Spells cast any time, never used up',
};

const panelFor = (row: Row): Open =>
  row === 'legendaryResistance' ? { kind: 'resistance' } : { kind: 'add', row };

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;

/**
 * The card's rows (#166, #169): Legendary and Resistance in one purple block
 * for the Dungeon Master, then Slots, Limited and At will. A pill's name uses
 * the spell or takes the action; its ⓘ, or an at will spell's name, opens its
 * details. Dots, diamonds, crowns and shields use and restore. Each row's +
 * adds to it, and the rows the Creature lacks are under Add another kind.
 */
export default function SpellRows({
  creature,
  edits,
  showLegendary: dmCard = false,
  cue,
  disabled = false,
  onLine,
  active = false,
}: {
  /** PROTOTYPE (#217): its own turn, when a Reaction spell marks nothing. */
  active?: boolean;
  creature: DisplayedCreature;
  /** Absent where the rows can't be changed. */
  edits?: SpellEdits;
  /** The Dungeon Master's card: Legendary Actions and Resistance are theirs alone. */
  showLegendary?: boolean;
  /** Its Legendary Action cue, during another Creature's turn: whose, and Skip. */
  cue?: { turnOf: string; onSkip: () => void };
  /** Greyed out, with why: a Controller's card while the Dungeon Master is away. */
  disabled?: string | false;
  onLine: (line: SpellLine | null) => void;
}) {
  const { id: creatureId, name, totalSpellSlots, usedSpellSlots } = creature;
  const entries = creature.spellsAndAbilities ?? [];
  const { variant, reaction, shield, controller, label: spellsName } = usePrototype();
  const showLegendary = dmCard && !controller;
  const rows = spellRows(creature);
  const [open, setOpen] = useState<Open>(null);
  const [revealed, setRevealed] = useState(false);
  const anchor = useRef<HTMLElement | null>(null);
  const group = useRef<HTMLDivElement>(null);
  /** The row whose + takes focus from Add another kind, which goes as it reveals the rows. */
  const revealedFirst = useRef<Row | null>(null);
  const live = !!edits && !disabled;

  // Focus lost with what had it (Add another kind, or a pop-up's form) goes to
  // the revealed row's +, the pop-up's button, or else the rows' first +.
  // Hovering with a mouse previews a spell's details, taking no focus.
  const hover = useRef<ReturnType<typeof setTimeout>>(undefined);
  const previewing = open?.kind === 'details' && !!open.preview;
  const wasPreview = useRef(false);
  useEffect(() => () => clearTimeout(hover.current), []);

  useEffect(() => {
    const preview = wasPreview.current;
    wasPreview.current = previewing;
    if (open || preview || document.activeElement !== document.body) return;
    const control = (row: Row) =>
      group.current?.querySelector<HTMLElement>(`[aria-label="${rowControlLabel(row)}"]`);
    const target = revealedFirst.current
      ? control(revealedFirst.current)
      : anchor.current?.isConnected
        ? anchor.current
        : group.current?.querySelector<HTMLElement>('.spell-row--add');
    revealedFirst.current = null;
    target?.focus();
  }, [open, revealed, previewing]);

  const filled: Record<Row, boolean> = {
    legendaryAction: rows.legendary.actions.length > 0,
    legendaryResistance: !!rows.resistance,
    slots: rows.slotLevels.length + rows.unlevelled.length > 0,
    limitedUse: rows.limited.length > 0,
    atWill: rows.atWill.length > 0,
  };
  const opened = (row: Row) =>
    (open?.kind === 'add' && open.row === row) ||
    (open?.kind === 'resistance' && row === 'legendaryResistance');
  const shown = (row: Row) => filled[row];
  const offered = showLegendary ? [...LEGENDARY_ROWS, ...SPELL_ROWS] : SPELL_ROWS;
  const missing = offered.filter((row) => !filled[row]);
  // Shown on the card being worked on, as its toolbar is.
  const offerKinds = !!edits && variant !== 'B' && missing.length > 0;
  const openFromToolbar = useEffectEvent((e: Event) => {
    const { id, anchor: button } = (e as CustomEvent<{ id: number; anchor: HTMLElement }>).detail;
    if (id !== creatureId || !live) return;
    anchor.current = button;
    setOpen(panelFor(offered.find((r) => filled[r]) ?? 'slots'));
  });
  useEffect(() => {
    window.addEventListener(OPEN_EVENT, openFromToolbar);
    return () => window.removeEventListener(OPEN_EVENT, openFromToolbar);
  }, []);
  const reactionRow = reaction === 'B';
  if (!reactionRow && !hasSpellRows(rows) && !offerKinds && !revealed && !open) return null;

  const openFrom = (target: HTMLElement, next: Open) => {
    anchor.current = target;
    setOpen(next);
  };
  const close = () => {
    setOpen(null);
    setRevealed(false);
  };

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

  /** A Reaction spell marks the Reaction too; its Undo restores it. */
  const reactWith = (spell: Spell | undefined, text: string, undo: () => void) => {
    const before = reactionOf(creature).state;
    if (active || !shield || !isReactionSpell(spell?.srdSpell)) return onLine({ text, undo });
    if (before !== 'available') {
      return onLine({
        text: `${text} (Reaction already ${before === 'used' ? 'used' : 'unavailable'})`,
        undo,
      });
    }
    setReaction(creatureId, true);
    onLine({
      text: `${text}, and its Reaction`,
      undo: () => {
        undo();
        setReaction(creatureId, false);
      },
    });
  };

  const spendSlot = (level: (typeof SPELL_LEVELS)[number], spell?: Spell) => {
    const total = totalSpellSlots?.[level] ?? 0;
    const used = Math.min(usedSpellSlots?.[level] ?? 0, total);
    if (!edits || used >= total) return;
    edits.addUsedSpellSlots(creatureId, level, used + 1);
    const text = `Used a ${level}-level slot${spell ? `: ${spell.name}` : ''}`;
    reactWith(spell, text, () => edits.addUsedSpellSlots(creatureId, level, used));
  };
  const spendLimitedUse = (entry: LimitedUse, spell?: Spell) => {
    if (!edits || entry.used >= entry.total) return;
    edits.setLimitedUseUsed(creatureId, entry.id, entry.used + 1);
    const text = `Used ${spell?.name ?? entry.name}`;
    reactWith(spell, text, () => edits.setLimitedUseUsed(creatureId, entry.id, entry.used));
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

  const rowControl = (target: Row) => {
    if (!edits || variant === 'B') return null;
    const label = rowControlLabel(target);
    const resistance = target === 'legendaryResistance';
    return (
      <button
        type="button"
        className="spell-row--add"
        aria-label={label}
        title={disabled || label}
        aria-haspopup="dialog"
        aria-expanded={opened(target)}
        aria-disabled={disabled ? 'true' : undefined}
        onClick={(e) => {
          if (disabled) return;
          openFrom(
            e.currentTarget,
            resistance
              ? { kind: 'resistance' }
              : { kind: 'add', row: target as Exclude<Row, 'legendaryResistance'> },
          );
        }}
      >
        <Pencil {...icon} />
      </button>
    );
  };

  const row = (target: Row, children: ReactNode) => (
    <div role="group" aria-label={ROW_LABEL[target]} className="spell-row" key={target}>
      <div className="spell-row--label">
        <span aria-hidden="true">{ROW_LABEL[target]}</span>
        {rowControl(target)}
      </div>
      <div className="spell-row--body">{children}</div>
    </div>
  );

  const slotSpellExpended = (level: (typeof SPELL_LEVELS)[number]) =>
    (usedSpellSlots?.[level] ?? 0) >= (totalSpellSlots?.[level] ?? 0);

  const details = open?.kind === 'details' ? locateSpell(entries, open.spellId) : null;
  const legendaryShown =
    showLegendary && (shown('legendaryAction') || shown('legendaryResistance'));

  return (
    <div role="group" aria-label={`${name} spells`} className="spell-rows" ref={group}>
      {reactionRow && <ReactionRow creature={creature} disabled={disabled} />}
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
                  // Action, or else the Legendary row's +.
                  requestAnimationFrame(() => {
                    const block = group.current?.querySelector('.spell-legendary');
                    const target =
                      block?.querySelector<HTMLElement>('.spell-pill--use') ??
                      block?.querySelector<HTMLElement>('.spell-row--add');
                    target?.focus();
                  });
                }}
              >
                Skip
              </button>
            </div>
          )}
          {shown('legendaryAction') &&
            row(
              'legendaryAction',
              <>
                {pool && pipButtons(pool)}
                {actions.map(actionPill)}
              </>,
            )}
          {shown('legendaryResistance') &&
            row('legendaryResistance', rows.resistance && pipButtons(rows.resistance))}
        </div>
      )}
      {shown('slots') &&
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
      {shown('limitedUse') &&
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
      {shown('atWill') &&
        row(
          'atWill',
          rows.atWill.map((spell) => namePill(spell, true)),
        )}
      {offerKinds && variant === 'A' && (
        <div className="proto-chips" role="group" aria-label="Add a row">
          <span>{hasSpellRows(rows) ? 'ADD' : 'ADD SPELLS OR ABILITIES'}</span>
          {missing.map((target) => (
            <button
              key={target}
              type="button"
              className="spell-rows--more"
              title={ROW_HINT[target]}
              aria-disabled={disabled ? 'true' : undefined}
              onClick={(e) => !disabled && openFrom(e.currentTarget, panelFor(target))}
            >
              <Plus {...icon} /> {ROW_LABEL[target]}
            </button>
          ))}
        </div>
      )}
      {offerKinds && variant === 'C' && (
        <button
          type="button"
          className="spell-rows--more"
          aria-haspopup="dialog"
          aria-disabled={disabled ? 'true' : undefined}
          onClick={(e) => !disabled && openFrom(e.currentTarget, { kind: 'menu' })}
        >
          <Plus {...icon} /> {hasSpellRows(rows) ? 'Add\u2026' : 'Add spells or abilities'}
        </button>
      )}
      {open?.kind === 'menu' && (
        <SpellPopover title={`Add for ${name}`} anchorRef={anchor} onClose={close}>
          <div className="proto-menu">
            {missing.map((target) => (
              <button key={target} type="button" onClick={() => setOpen(panelFor(target))}>
                <strong>{ROW_LABEL[target]}</strong>
                <span>{ROW_HINT[target]}</span>
              </button>
            ))}
          </div>
        </SpellPopover>
      )}
      {(open?.kind === 'add' || open?.kind === 'resistance') && edits && (
        <SpellPopover
          key={variant === 'B' ? 'tabs' : open.kind}
          title={
            variant === 'B'
              ? `${spellsName} for ${name}`
              : `${variant === 'A' ? 'Edit ' : ''}${
                  ROW_LABEL[open.kind === 'add' ? open.row : 'legendaryResistance']
                } for ${name}`
          }
          anchorRef={anchor}
          onClose={close}
        >
          {variant === 'B' && (
            <div className="proto-tabs">
              {offered
                .flatMap((target) =>
                  target === 'slots'
                    ? [
                        {
                          text: 'Leveled',
                          panel: panelFor(target),
                          hint: 'Spells cast from spell slots',
                        },
                        {
                          text: 'Slots',
                          panel: { kind: 'add', row: 'slots', part: 'slots' } as Open,
                          hint: 'Spell slots per level',
                        },
                      ]
                    : [
                        {
                          text: ROW_LABEL[target],
                          panel: panelFor(target),
                          hint: ROW_HINT[target],
                        },
                      ],
                )
                .map(({ text, panel, hint }) => (
                  <button
                    key={text}
                    type="button"
                    title={hint}
                    aria-pressed={JSON.stringify(panel) === JSON.stringify(open)}
                    onClick={() => setOpen(panel)}
                  >
                    {text}
                  </button>
                ))}
            </div>
          )}
          {open.kind === 'resistance' ? (
            <Stepper
              label="Legendary Resistance"
              shortLabel="Per day"
              value={rows.resistance?.total ?? 0}
              max={MAX_LIMITED_USES}
              onChange={(total) => edits.setLegendaryResistance(creatureId, total)}
            />
          ) : open.row === 'legendaryAction' ? (
            <AddLegendaryPanel
              key={open.row}
              countsFirst={variant === 'A'}
              creature={creature}
              pool={pool}
              actions={actions}
              onRemove={({ id, name: removed }) => {
                edits.removeSpell(creatureId, id);
                onLine({
                  text: `Removed ${removed}`,
                  undo: () => edits.undoRemoval(creatureId, id),
                });
              }}
              onAdd={(action) => {
                edits.addLegendaryAction(creatureId, action);
              }}
              onSetPool={(total) => edits.setLegendaryPool(creatureId, total)}
            />
          ) : (
            <AddSpellPanel
              key={`${open.row}-${open.part}`}
              part={variant === 'B' && open.row === 'slots' ? (open.part ?? 'form') : undefined}
              countsFirst={variant === 'A'}
              creature={creature}
              usedAs={open.row}
              onAdd={(spell) => {
                edits.addSpell(creatureId, spell);
              }}
              onAddAbility={(ability) => {
                edits.addAbility(creatureId, ability);
              }}
              onSetSlots={(level, slots) => edits.addTotalSpellSlots(creatureId, level, slots)}
            />
          )}
        </SpellPopover>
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
