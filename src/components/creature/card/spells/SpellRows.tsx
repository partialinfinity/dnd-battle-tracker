import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Info, Plus } from 'lucide-react';
import SpellPopover from './SpellPopover';
import { forMouse } from './forMouse';
import AddSpellPanel from './AddSpellPanel';
import SpellDetails from './SpellDetails';
import { USED_AS, type UsedAs } from './SpellUseFields';
import {
  hasSpellRows,
  isAvailable,
  limitLabel,
  pipName,
  spellRows,
  type PipGroup,
} from '../../../../display/spellRows';
import { SPELL_LEVELS } from '../../../../domain/spellcasting';
import type { DisplayedCreature, LimitedUse, Spell } from '../../../../domain/types';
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
>;

/**
 * The line at the bottom of the card: what was just spent or removed, and its
 * Undo, which takes focus after a removal, when what had it is gone.
 */
/** What the card last reported of its spells: Undo, when it can be undone; focus, to take the focus. */
export type SpellLine = { text: string; undo?: () => void; focus?: boolean };

/** What is open: a row's + panel, or a spell's details, as a preview while the mouse rests on it. */
type Open =
  { kind: 'add'; usedAs: UsedAs } | { kind: 'details'; spellId: number; preview?: boolean } | null;

/** How long the mouse rests on a spell before its details preview, and leaves before they go. */
const PREVIEW_DELAY = 400;
const PREVIEW_LINGER = 200;

const ROWS: UsedAs[] = ['slots', 'limitedUse', 'atWill'];
const icon = { size: 14, strokeWidth: 2, 'aria-hidden': true } as const;

/**
 * The card's Slots, Limited and At will rows (#166). A pill's name uses the
 * spell; its ⓘ, or an at will spell's name, opens its details. Dots and
 * diamonds use and restore. Each row's + adds a spell used that way, and the
 * rows the Creature lacks are under Add another kind.
 */
export default function SpellRows({
  creature,
  edits,
  disabled = false,
  onLine,
}: {
  creature: DisplayedCreature;
  /** Absent where the rows can't be changed. */
  edits?: SpellEdits;
  /** Greyed out, with why: a Controller's card while the Dungeon Master is away. */
  disabled?: string | false;
  onLine: (line: SpellLine | null) => void;
}) {
  const { id: creatureId, name, totalSpellSlots, usedSpellSlots } = creature;
  const entries = creature.spellsAndAbilities ?? [];
  const rows = spellRows(creature);
  const [open, setOpen] = useState<Open>(null);
  const [revealed, setRevealed] = useState(false);
  const anchor = useRef<HTMLElement | null>(null);
  const group = useRef<HTMLDivElement>(null);
  /** The row whose + takes focus from Add another kind, which goes as it reveals the rows. */
  const revealedFirst = useRef<UsedAs | null>(null);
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
    const add = (row: UsedAs) =>
      group.current?.querySelector<HTMLElement>(`[aria-label="Add to ${USED_AS[row]}"]`);
    const target = revealedFirst.current
      ? add(revealedFirst.current)
      : anchor.current?.isConnected
        ? anchor.current
        : group.current?.querySelector<HTMLElement>('.spell-row--add');
    revealedFirst.current = null;
    target?.focus();
  }, [open, revealed, previewing]);

  const filled: Record<UsedAs, boolean> = {
    slots: rows.slotLevels.length + rows.unlevelled.length > 0,
    limitedUse: rows.limited.length > 0,
    atWill: rows.atWill.length > 0,
  };
  const shown = (usedAs: UsedAs) =>
    filled[usedAs] || (!!edits && (revealed || (open?.kind === 'add' && open.usedAs === usedAs)));
  const missing = ROWS.filter((usedAs) => !filled[usedAs]);
  // Shown on the card being worked on, as its toolbar is.
  const offerKinds = !!edits && !revealed && missing.length > 0;
  if (!hasSpellRows(rows) && !offerKinds && !revealed && !open) return null;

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

  const spendSlot = (level: (typeof SPELL_LEVELS)[number], spell?: Spell) => {
    const total = totalSpellSlots?.[level] ?? 0;
    const used = Math.min(usedSpellSlots?.[level] ?? 0, total);
    if (!edits || used >= total) return;
    edits.addUsedSpellSlots(creatureId, level, used + 1);
    const text = `Used a ${level}-level slot${spell ? `: ${spell.name}` : ''}`;
    onLine({ text, undo: () => edits.addUsedSpellSlots(creatureId, level, used) });
  };
  const spendLimitedUse = (entry: LimitedUse, spell?: Spell) => {
    if (!edits || entry.used >= entry.total) return;
    edits.setLimitedUseUsed(creatureId, entry.id, entry.used + 1);
    const text = `Used ${spell?.name ?? entry.name}`;
    onLine({ text, undo: () => edits.setLimitedUseUsed(creatureId, entry.id, entry.used) });
  };

  const tapPip = (pips: PipGroup, index: number) => {
    if (!live) return;
    if (isAvailable(pips, index)) {
      if (pips.kind === 'slot') spendSlot(pips.key);
      else spendLimitedUse(entries.find(({ id }) => id === pips.key) as LimitedUse);
      return;
    }
    if (pips.kind === 'slot') edits.addUsedSpellSlots(creatureId, pips.key, pips.used - 1);
    else edits.setLimitedUseUsed(creatureId, pips.key, pips.used - 1);
    onLine(null);
  };

  const pipButtons = (pips: PipGroup) => (
    <span className={`spell-pips spell-pips__${pips.kind}`}>
      {Array.from({ length: pips.total }, (_, i) => {
        const available = isAvailable(pips, i);
        const className = `spell-pip${available ? ' spell-pip__available' : ''}`;
        if (!edits) return <span key={i} className={className} aria-hidden="true" />;
        return (
          <button
            key={i}
            type="button"
            className={className}
            aria-label={pipName(pips, i)}
            title={disabled || (available ? 'Use' : 'Restore')}
            aria-disabled={disabled ? 'true' : undefined}
            onClick={() => tapPip(pips, i)}
          />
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
    const opened = open?.kind === 'details' && open.spellId === spell.id;
    return (
      <button
        type="button"
        className={className}
        aria-label={`${spell.name} details`}
        title={label ? 'Details' : undefined}
        aria-haspopup="dialog"
        aria-expanded={opened}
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

  /** A spell with nothing to spend from its name: the name opens its details. */
  const namePill = (spell: Spell, muted: boolean) => (
    <span key={spell.id} className={`spell-pill${muted ? ' spell-pill__muted' : ''}`}>
      {detailsButton(spell, 'spell-pill--name', spell.name, false)}
    </span>
  );

  const row = (usedAs: UsedAs, children: ReactNode) => (
    <div role="group" aria-label={USED_AS[usedAs]} className="spell-row" key={usedAs}>
      <div className="spell-row--label">
        <span aria-hidden="true">{USED_AS[usedAs]}</span>
        {edits && (
          <button
            type="button"
            className="spell-row--add"
            aria-label={`Add to ${USED_AS[usedAs]}`}
            title={disabled || `Add to ${USED_AS[usedAs]}`}
            aria-haspopup="dialog"
            aria-expanded={open?.kind === 'add' && open.usedAs === usedAs}
            aria-disabled={disabled ? 'true' : undefined}
            onClick={(e) => !disabled && openFrom(e.currentTarget, { kind: 'add', usedAs })}
          >
            <Plus {...icon} />
          </button>
        )}
      </div>
      <div className="spell-row--body">{children}</div>
    </div>
  );

  const slotSpellExpended = (level: (typeof SPELL_LEVELS)[number]) =>
    (usedSpellSlots?.[level] ?? 0) >= (totalSpellSlots?.[level] ?? 0);

  const details = open?.kind === 'details' ? locateSpell(entries, open.spellId) : null;

  return (
    <div role="group" aria-label={`${name} spells`} className="spell-rows" ref={group}>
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
      {offerKinds && (
        <button
          type="button"
          className="spell-rows--more"
          title={disabled || undefined}
          aria-disabled={disabled ? 'true' : undefined}
          onClick={(e) => {
            if (disabled) return;
            revealedFirst.current = missing[0];
            e.currentTarget.blur();
            setRevealed(true);
          }}
        >
          <Plus {...icon} /> Add another kind
        </button>
      )}
      {open?.kind === 'add' && edits && (
        <SpellPopover
          title={`Add to ${USED_AS[open.usedAs]} for ${name}`}
          anchorRef={anchor}
          onClose={close}
        >
          <AddSpellPanel
            creature={creature}
            usedAs={open.usedAs}
            onAdd={(spell) => {
              edits.addSpell(creatureId, spell);
              close();
            }}
            onAddAbility={(ability) => {
              edits.addAbility(creatureId, ability);
              close();
            }}
            onSetSlots={(level, slots) => edits.addTotalSpellSlots(creatureId, level, slots)}
          />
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
