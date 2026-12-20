import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Activity, ChevronDown, Ellipsis, NotebookPen, Sparkles, Zap } from 'lucide-react';
import useAutoClosable from '../../widgets/useAutoClosable';
import { iconProps } from '../../glyphs/iconProps';
import { OPEN_EVENT, usePrototype } from '../../../prototype-card-rows/store';
import { reactionOf, setReaction } from '../../../prototype-reaction/reaction';
import HitPointsField from './HitPointsField';
import { HpToolMenu } from './tool-menus/hp';
import { ConditionsToolMenu } from './tool-menus/conditions';
import { NotesToolMenu } from './tool-menus/notes';
import { MoreToolMenu } from './tool-menus/more';
import type { ToolMenuProps } from './toolbar';
import type { Creature } from '../../../domain/types';
import type { CreatureManagement } from '../../app/creatureManagement';
import { AWAY, type ControllerMode } from '../../player/controllerMode';

type Menu = 'hp' | 'conditions' | 'notes' | 'more';

const MENUS: Record<Menu, (props: ToolMenuProps) => ReactNode> = {
  hp: HpToolMenu,
  conditions: ConditionsToolMenu,
  notes: NotesToolMenu,
  more: MoreToolMenu,
};

/** The toolbar's controls in order: the roving tabindex moves between them. */
const TOOLS = [
  'damage',
  'hp',
  'heal',
  'hp-menu',
  'conditions',
  'notes',
  'spells',
  'react',
  'more',
] as const;
type Tool = (typeof TOOLS)[number];
const toolIndex = (tool: Tool) => TOOLS.indexOf(tool);

/** Tabbing into the toolbar lands in the HP field. */
const FIRST_TABBABLE = toolIndex('hp');

type NavigationKey = 'arrowleft' | 'arrowright' | 'home' | 'end';

function navigationKey(e: KeyboardEvent): NavigationKey | null {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return null;
  const key = e.key.toLowerCase();
  return ['arrowleft', 'arrowright', 'home', 'end'].includes(key) ? (key as NavigationKey) : null;
}

/**
 * The creature toolbar, at the bottom of the card: the HP field (− · amount ·
 * + · the HP menu) · Conditions · Notes · More. Arrow keys,
 * Home and End move between its controls; one menu at a time opens under it.
 */
export default function CreatureToolbar({
  creature,
  creatureManagement,
  active,
  controller,
}: {
  creature: Creature;
  creatureManagement: CreatureManagement;
  active: boolean;
  /**
   * On a Controller's own card: only the tools their intents cover, which
   * send them, greyed out while the Dungeon Master is away (ADR 0004).
   */
  controller?: ControllerMode;
}) {
  const { id, name, selected, healthPoints, maxHealthPoints, temporaryHealthPoints, notes } =
    creature;
  const [focused, setFocused] = useState(false);
  const { variant, reaction, label: spellsName } = usePrototype();
  const reacting = reactionOf(creature);
  const [openMenu, setOpenMenu] = useState<Menu | null>(null);
  const [tabbable, setTabbable] = useState(FIRST_TABBABLE);
  const toolbarRef = useRef<HTMLDivElement>(null);

  const wrapperId = `toolbar-wrapper-${id}`;
  const toolMenuId = `${id}-tool-menu`;

  const tools = () =>
    Array.from(toolbarRef.current?.querySelectorAll<HTMLElement>('[data-tool]') ?? []);
  const focusTool = (i: number) => tools()[i]?.focus();

  const closeMenu = () => setOpenMenu(null);
  const toggleMenu = (menu: Menu) => setOpenMenu((open) => (open === menu ? null : menu));

  useAutoClosable({
    closable: focused,
    wrapperId,
    onClickToClose: () => {
      setFocused(false);
      closeMenu();
    },
    onTabToClose: () => {
      setFocused(false);
      closeMenu();
    },
    onEscapeToClose: (e) => {
      const target = e.target as Element;
      const inNotesCombobox = target.getAttribute('id') === `combobox-notes-wrapper-${id}`;
      if (!inNotesCombobox) {
        closeMenu();
        focusTool(tabbable);
      }
    },
  });

  const onToolbarKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const key = navigationKey(e);
    if (!key) return;
    const focused = document.activeElement as HTMLElement | null;
    // In the HP field, with something typed, the keys move the caret.
    if (focused instanceof HTMLInputElement && focused.value) return;
    const all = tools();
    const current = focused ? all.indexOf(focused) : -1;
    if (current < 0) return;
    const last = all.length - 1;
    const next = {
      home: 0,
      end: last,
      arrowleft: current === 0 ? last : current - 1,
      arrowright: current === last ? 0 : current + 1,
    }[key];
    e.preventDefault();
    all[next]?.focus();
  };

  const toolProps = (tool: Tool) => ({
    'data-tool': tool,
    tabIndex: toolIndex(tool) === tabbable ? 0 : -1,
    onFocus: () => setTabbable(toolIndex(tool)),
  });

  const disabled = selected ? 'true' : 'false';
  const away = !!controller?.away;
  // Whatever menu is open closes when the Dungeon Master goes away.
  if (away && openMenu) setOpenMenu(null);

  const menuButton = (
    menu: Menu,
    tool: Tool,
    label: string,
    icon: ReactNode,
    { showLabel = true, badge }: { showLabel?: boolean; badge?: ReactNode } = {},
  ) => (
    <button
      type="button"
      className={`creature-toolbar-button${showLabel ? '' : ' creature-toolbar-button__icon'}`}
      {...toolProps(tool)}
      id={`${toolMenuId}-${menu}`}
      aria-label={showLabel ? undefined : label}
      aria-haspopup="true"
      aria-controls={toolMenuId}
      aria-expanded={openMenu === menu}
      // A selected Creature is changed with the others selected. The HP menu's
      // Down and Stabilize, and More, act on all of them. On a Controller's
      // card, nothing opens while the Dungeon Master is away.
      aria-disabled={away ? 'true' : menu === 'more' || menu === 'hp' ? undefined : disabled}
      title={away ? AWAY : showLabel ? undefined : label}
      onClick={() => {
        if (away) return;
        if (selected && menu !== 'more' && menu !== 'hp') return;
        toggleMenu(menu);
      }}
    >
      {icon}
      {showLabel && <span className="creature-toolbar-button--label">{label}</span>}
      {badge}
    </button>
  );

  const ToolMenu = openMenu ? MENUS[openMenu] : null;

  return (
    <div
      className={`creature-toolbar-wrapper${focused ? ' creature-toolbar-wrapper__focused' : ''}`}
      id={wrapperId}
      onFocus={() => setFocused(true)}
    >
      <div
        role="toolbar"
        aria-label={`${name} toolbar`}
        className="creature-toolbar"
        ref={toolbarRef}
        onKeyDown={onToolbarKeyDown}
      >
        <HitPointsField
          name={name}
          disabled={selected || controller?.away}
          sends={!!controller}
          controlProps={(control) => toolProps(control)}
          refuse={(change) => {
            if (healthPoints === null || healthPoints === undefined) {
              return 'Set Max HP in the HP menu first';
            }
            if (change === 'damage' && healthPoints <= 0 && !temporaryHealthPoints) {
              return `${name} has no hit points left`;
            }
            if (change === 'heal' && healthPoints >= (maxHealthPoints ?? 0)) {
              return `${name} is at full hit points`;
            }
            return null;
          }}
          apply={(change, amount) => {
            if (controller) return controller.send({ op: change, creatureId: id, amount });
            if (change === 'damage') creatureManagement.damageCreature(id, amount);
            else creatureManagement.healCreature(id, amount);
            return true;
          }}
        >
          {menuButton('hp', 'hp-menu', 'Hit point options', <ChevronDown {...iconProps} />, {
            showLabel: false,
          })}
        </HitPointsField>
        {menuButton('conditions', 'conditions', 'Conditions', <Activity {...iconProps} />)}
        {menuButton('notes', 'notes', 'Notes', <NotebookPen {...iconProps} />, {
          badge:
            notes.length > 0 ? (
              <span className="creature-toolbar-button--badge" title="Has notes" />
            ) : undefined,
        })}
        {variant === 'B' && (
          <button
            type="button"
            className="creature-toolbar-button"
            {...toolProps('spells')}
            aria-haspopup="dialog"
            aria-disabled={away ? 'true' : disabled}
            title={away ? AWAY : undefined}
            onClick={(e) => {
              if (away || selected) return;
              closeMenu();
              window.dispatchEvent(
                new CustomEvent(OPEN_EVENT, { detail: { id, anchor: e.currentTarget } }),
              );
            }}
          >
            <Sparkles {...iconProps} />
            <span className="creature-toolbar-button--label">{spellsName}</span>
          </button>
        )}
        {reaction === 'C' && (
          <button
            type="button"
            className="creature-toolbar-button proto-react-toggle"
            {...toolProps('react')}
            aria-pressed={reacting.state === 'used'}
            aria-disabled={away || reacting.state === 'cant' ? 'true' : disabled}
            title={
              away ? AWAY : reacting.state === 'cant' ? `Can't react: ${reacting.why}` : undefined
            }
            onClick={() => {
              if (away || selected || reacting.state === 'cant') return;
              setReaction(id, reacting.state === 'available');
            }}
          >
            <Zap {...iconProps} />
            <span className="creature-toolbar-button--label">Reaction</span>
          </button>
        )}
        {menuButton('more', 'more', 'More', <Ellipsis {...iconProps} />, { showLabel: false })}
      </div>
      <div
        role="menu"
        aria-label={`${name} tool menu`}
        style={{ display: ToolMenu ? 'block' : 'none' }}
        id={toolMenuId}
        className="creature-tool-menu"
      >
        {ToolMenu && (
          <ToolMenu
            creature={creature}
            creatureManagement={creatureManagement}
            active={active}
            toolMenuId={toolMenuId}
            controller={controller}
          />
        )}
      </div>
    </div>
  );
}
