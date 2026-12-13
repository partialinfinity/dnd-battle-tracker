import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  Activity,
  ChevronDown,
  Ellipsis,
  Heart,
  Minus,
  NotebookPen,
  Plus,
  WandSparkles,
} from 'lucide-react';
import useAutoClosable from '../../widgets/useAutoClosable';
import { iconProps } from '../../glyphs/iconProps';
import {
  readHitPointsEntry,
  hitPointsMessage,
  type HitPointsEntry,
} from '../../../display/hitPointsEntry';
import { HpToolMenu } from './tool-menus/hp';
import { ConditionsToolMenu } from './tool-menus/conditions';
import { NotesToolMenu } from './tool-menus/notes';
import { SpellcastingToolMenu } from './tool-menus/spellcasting';
import { MoreToolMenu } from './tool-menus/more';
import type { ToolMenuProps } from './toolbar';
import type { Creature } from '../../../domain/types';
import type { CreatureManagement } from '../../app/creatureManagement';

type Menu = 'hp' | 'conditions' | 'notes' | 'spellcasting' | 'more';

const MENUS: Record<Menu, (props: ToolMenuProps) => ReactNode> = {
  hp: HpToolMenu,
  conditions: ConditionsToolMenu,
  notes: NotesToolMenu,
  spellcasting: SpellcastingToolMenu,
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
  'spellcasting',
  'more',
] as const;
type Tool = (typeof TOOLS)[number];
const toolIndex = (tool: Tool) => TOOLS.indexOf(tool);

/** Tabbing into the toolbar lands in the HP field. */
const FIRST_TABBABLE = toolIndex('hp');

/** How long the HP field's status line stays. */
export const HP_MESSAGE_FOR = 3000;

type NavigationKey = 'arrowleft' | 'arrowright' | 'home' | 'end';

function navigationKey(e: KeyboardEvent): NavigationKey | null {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return null;
  const key = e.key.toLowerCase();
  return ['arrowleft', 'arrowright', 'home', 'end'].includes(key) ? (key as NavigationKey) : null;
}

/**
 * The creature toolbar, at the bottom of the card: the HP field (− · amount ·
 * + · the HP menu) · Conditions · Notes · Spellcasting · More. Arrow keys,
 * Home and End move between its controls; one menu at a time opens under it.
 */
export default function CreatureToolbar({
  creature,
  creatureManagement,
  active,
}: {
  creature: Creature;
  creatureManagement: CreatureManagement;
  active: boolean;
}) {
  const { id, name, selected, healthPoints, maxHealthPoints, temporaryHealthPoints, notes } =
    creature;
  const [focused, setFocused] = useState(false);
  const [openMenu, setOpenMenu] = useState<Menu | null>(null);
  const [tabbable, setTabbable] = useState(FIRST_TABBABLE);
  const [hpText, setHpText] = useState('');
  const [hpMessage, setHpMessage] = useState<{ text: string; key: number } | null>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  const wrapperId = `toolbar-wrapper-${id}`;
  const toolMenuId = `${id}-tool-menu`;

  useEffect(() => {
    if (!hpMessage) return undefined;
    const timeout = setTimeout(() => setHpMessage(null), HP_MESSAGE_FOR);
    return () => clearTimeout(timeout);
  }, [hpMessage]);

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

  const say = (text: string) =>
    setHpMessage((previous) => ({ text, key: (previous?.key ?? 0) + 1 }));

  const changeHitPoints = (change: 'damage' | 'heal') => {
    if (selected) return;
    const entry: HitPointsEntry | null = readHitPointsEntry(hpText);
    if (!entry) {
      say('Type a number or dice, like 2d6+3');
      return;
    }
    if (healthPoints === null || healthPoints === undefined) {
      say('Set Max HP in the HP menu first');
      return;
    }
    if (change === 'damage' && healthPoints <= 0 && !temporaryHealthPoints) {
      say(`${name} has no hit points left`);
      return;
    }
    if (change === 'heal' && healthPoints >= (maxHealthPoints ?? 0)) {
      say(`${name} is at full hit points`);
      return;
    }
    if (change === 'damage') creatureManagement.damageCreature(id, entry.amount);
    else creatureManagement.healCreature(id, entry.amount);
    say(hitPointsMessage(change, entry));
    setHpText('');
  };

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
      title={showLabel ? undefined : label}
      aria-haspopup="true"
      aria-controls={toolMenuId}
      aria-expanded={openMenu === menu}
      // A selected Creature is changed with the others selected. The HP menu's
      // Down and Stabilize, and More, act on all of them.
      aria-disabled={menu === 'more' || menu === 'hp' ? undefined : disabled}
      onClick={() => {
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
        <div className="hp-field" role="group" aria-label={`${name} hit points`}>
          <Heart {...iconProps} size={18} className="hp-field--glyph" />
          <button
            type="button"
            className="creature-toolbar-button creature-toolbar-button__icon hp-field--button"
            {...toolProps('damage')}
            aria-label={`Damage ${name}`}
            title="Damage (Enter)"
            aria-disabled={disabled}
            onClick={() => changeHitPoints('damage')}
          >
            <Minus {...iconProps} />
          </button>
          <input
            className="hp-field--input"
            {...toolProps('hp')}
            aria-label={`Damage or heal ${name}: amount or dice`}
            aria-disabled={disabled}
            readOnly={selected}
            placeholder="HP ±"
            value={hpText}
            size={5}
            autoComplete="off"
            onChange={(e) => setHpText(e.target.value)}
            onKeyDown={(e) => {
              // Enter damages, Shift+Enter heals (hotkeys.damageCreature, healCreature).
              if (e.key !== 'Enter' || e.altKey || e.ctrlKey || e.metaKey) return;
              e.preventDefault();
              changeHitPoints(e.shiftKey ? 'heal' : 'damage');
            }}
          />
          <button
            type="button"
            className="creature-toolbar-button creature-toolbar-button__icon hp-field--button"
            {...toolProps('heal')}
            aria-label={`Heal ${name}`}
            title="Heal (Shift+Enter)"
            aria-disabled={disabled}
            onClick={() => changeHitPoints('heal')}
          >
            <Plus {...iconProps} />
          </button>
          {menuButton('hp', 'hp-menu', 'Hit point options', <ChevronDown {...iconProps} />, {
            showLabel: false,
          })}
          <span className="hp-field--status" role="status">
            {hpMessage && (
              <span key={hpMessage.key} className="hp-field--message">
                {hpMessage.text}
              </span>
            )}
          </span>
        </div>
        {menuButton('conditions', 'conditions', 'Conditions', <Activity {...iconProps} />)}
        {menuButton('notes', 'notes', 'Notes', <NotebookPen {...iconProps} />, {
          badge:
            notes.length > 0 ? (
              <span className="creature-toolbar-button--badge" title="Has notes" />
            ) : undefined,
        })}
        {menuButton(
          'spellcasting',
          'spellcasting',
          'Spellcasting',
          <WandSparkles {...iconProps} />,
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
          />
        )}
      </div>
    </div>
  );
}
