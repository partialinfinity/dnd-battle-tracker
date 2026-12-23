import { useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { ChevronRight, Trash2 } from 'lucide-react';
import SpellPopover from './SpellPopover';
import AddSpellPanel from './AddSpellPanel';
import AddLegendaryPanel from './AddLegendaryPanel';
import LegendaryPoolStepper from './LegendaryPoolStepper';
import SlotsPanel from './SlotsPanel';
import Stepper from './Stepper';
import type { SpellEdits } from './spellEdits';
import type { SpellLineText } from './SpellLine';
import {
  levelLabel,
  limitLabel,
  spellRows,
  type SpellRowsModel,
} from '../../../../display/spellRows';
import { MAX_LIMITED_USES } from '../../../../domain/spellcasting';
import type { DisplayedCreature } from '../../../../domain/types';
import { spellsOf } from '../../../../state/SpellsAndAbilitiesManager';

/** The dialog's tabs: Leveled adds a spell cast from slots, Slots sets them per level. */
type Tab = 'legendary' | 'resistance' | 'leveled' | 'slots' | 'limited' | 'atWill';

const TAB_LABEL: Record<Tab, string> = {
  legendary: 'Legendary',
  resistance: 'Resistance',
  leveled: 'Leveled',
  slots: 'Slots',
  limited: 'Limited',
  atWill: 'At will',
};

const LEGENDARY_TABS: Tab[] = ['legendary', 'resistance'];
const SPELL_TABS: Tab[] = ['leveled', 'slots', 'limited', 'atWill'];

/** What a tab's list calls what it lists. */
const LIST_LABEL: Partial<Record<Tab, string>> = {
  legendary: 'Legendary Actions',
  leveled: 'Spells',
  limited: 'Spells & Abilities',
  atWill: 'Spells',
};

/** A line of a tab's list: what it reads, and the spell or ability it removes. */
type Line = { id: number; name: string; text: string };

/** Whether the Creature has anything on a tab: the dialog opens on the first that does. */
function has(rows: SpellRowsModel, tab: Tab) {
  return {
    legendary: rows.legendary.actions.length > 0,
    resistance: !!rows.resistance,
    leveled: rows.unlevelled.length > 0 || rows.slotLevels.some(({ spells }) => spells.length > 0),
    slots: rows.slotLevels.some(({ pips }) => pips.total > 0),
    limited: rows.limited.length > 0,
    atWill: rows.atWill.length > 0,
  }[tab];
}

/**
 * What a tab lists. Leveled: by level, those with none last. Limited: a line
 * for each spell or ability, those that share uses a line each.
 */
function linesOf(rows: SpellRowsModel, tab: Tab): Line[] {
  if (tab === 'legendary') {
    return rows.legendary.actions.map(({ id, name }) => ({ id, name, text: name }));
  }
  if (tab === 'leveled') {
    return [...rows.slotLevels.flatMap(({ spells }) => spells), ...rows.unlevelled].map(
      ({ id, name, level }) => ({
        id,
        name,
        text: level ? `${name} · ${levelLabel(level)}` : name,
      }),
    );
  }
  if (tab === 'limited') {
    return rows.limited.flatMap(({ entry }) =>
      spellsOf(entry).map(({ id, name }) => ({
        id,
        name,
        text: `${name} · ${limitLabel(entry.limit, entry.total)}`,
      })),
    );
  }
  if (tab === 'atWill') return rows.atWill.map(({ id, name }) => ({ id, name, text: name }));
  return [];
}

/**
 * The toolbar's Spells & Abilities dialog (#221): a tab for each kind of row,
 * Legendary and Resistance the Dungeon Master's alone. It opens on the first
 * the Creature has. Add keeps it open for the next. Under each Add form, what
 * the Creature has on that tab, closed until opened, each with a way off:
 * Undo is the card's.
 */
export default function SpellsDialog({
  creature,
  edits,
  showLegendary,
  anchorRef,
  onClose,
  onLine,
}: {
  creature: DisplayedCreature;
  edits: SpellEdits;
  showLegendary: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  onLine: (line: SpellLineText | null) => void;
}) {
  const { id: creatureId, name } = creature;
  const rows = spellRows(creature);
  const tabs = showLegendary ? [...LEGENDARY_TABS, ...SPELL_TABS] : SPELL_TABS;
  const [tab, setTab] = useState<Tab>(() => tabs.find((t) => has(rows, t)) ?? 'leveled');
  /** Which lists are open: each starts closed, and stays as it is through adds and removes. */
  const [listOpen, setListOpen] = useState<Partial<Record<Tab, boolean>>>({});
  const tablist = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const tabId = (t: Tab) => `${id}-${t}-tab`;
  const panelId = `${id}-panel`;

  const onTabKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    const at = tabs.indexOf(tab);
    const next =
      e.key === 'Home'
        ? tabs[0]
        : e.key === 'End'
          ? tabs[tabs.length - 1]
          : step
            ? tabs[(at + step + tabs.length) % tabs.length]
            : null;
    if (!next) return;
    e.preventDefault();
    setTab(next);
    tablist.current?.querySelector<HTMLElement>(`#${CSS.escape(tabId(next))}`)?.focus();
  };

  const remove = (line: Line, index: number, lines: Line[]) => {
    // What had the focus goes: the next line's Remove takes it, or else the
    // line before, or else the tab.
    const buttons = list.current?.querySelectorAll<HTMLElement>('.spell-list--remove');
    const next = lines.length > 1 ? (buttons?.[index + 1] ?? buttons?.[index - 1]) : null;
    edits.removeSpell(creatureId, line.id);
    onLine({ text: `Removed ${line.name}`, undo: () => edits.undoRemoval(creatureId, line.id) });
    (next ?? document.getElementById(tabId(tab)))?.focus();
  };

  const lines = linesOf(rows, tab);
  const listLabel = LIST_LABEL[tab];
  const opened = !!listOpen[tab];
  const listing = listLabel && lines.length > 0 && (
    <div className="spell-list">
      <button
        type="button"
        className="spell-list--toggle"
        aria-expanded={opened}
        onClick={() => setListOpen({ ...listOpen, [tab]: !opened })}
      >
        <ChevronRight size={16} aria-hidden="true" className="spell-list--chevron" />
        {listLabel} ({lines.length})
      </button>
      {opened && (
        <ul ref={list} aria-label={listLabel}>
          {lines.map((line, index) => (
            <li key={line.id}>
              <span className="spell-list--line">{line.text}</span>
              <button
                type="button"
                className="spell-list--remove"
                aria-label={`Remove ${line.name}`}
                title="Remove"
                onClick={() => remove(line, index, lines)}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const panel = () => {
    switch (tab) {
      case 'legendary':
        return (
          <>
            <AddLegendaryPanel
              creature={creature}
              onAdd={(action) => edits.addLegendaryAction(creatureId, action)}
            />
            {listing}
            {rows.legendary.pool && (
              <LegendaryPoolStepper
                pool={rows.legendary.pool}
                onSetPool={(total) => edits.setLegendaryPool(creatureId, total)}
              />
            )}
          </>
        );
      case 'resistance':
        return (
          <Stepper
            label="Legendary Resistance"
            shortLabel="Per day"
            value={rows.resistance?.total ?? 0}
            max={MAX_LIMITED_USES}
            onChange={(total) => edits.setLegendaryResistance(creatureId, total)}
          />
        );
      case 'slots':
        return (
          <SlotsPanel
            creature={creature}
            onSetSlots={(level, slots) => edits.addTotalSpellSlots(creatureId, level, slots)}
          />
        );
      default:
        return (
          <>
            <AddSpellPanel
              creature={creature}
              usedAs={tab === 'leveled' ? 'slots' : tab === 'limited' ? 'limitedUse' : 'atWill'}
              onAdd={(spell) => edits.addSpell(creatureId, spell)}
              onAddAbility={(ability) => edits.addAbility(creatureId, ability)}
            />
            {listing}
          </>
        );
    }
  };

  return (
    <SpellPopover
      title={`Spells & Abilities for ${name}`}
      anchorRef={anchorRef}
      onClose={onClose}
      wide
    >
      <div
        role="tablist"
        aria-label="Kinds of spell and ability"
        className="spell-tabs"
        ref={tablist}
      >
        {tabs.map((t) => (
          <button
            key={t}
            id={tabId(t)}
            type="button"
            role="tab"
            className="spell-tabs--tab"
            aria-selected={t === tab}
            aria-controls={panelId}
            tabIndex={t === tab ? 0 : -1}
            onClick={() => setTab(t)}
            onKeyDown={onTabKeyDown}
          >
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={panelId} aria-labelledby={tabId(tab)} key={tab}>
        {panel()}
      </div>
    </SpellPopover>
  );
}
