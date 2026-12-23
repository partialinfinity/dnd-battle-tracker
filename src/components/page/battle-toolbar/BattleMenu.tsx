import { Fragment, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import isHotkey from 'is-hotkey';
import { Check, Menu } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import useNavigableList from '../../widgets/useNavigableList';
import useAutoClosable from '../../widgets/useAutoClosable';
import useWindowEvent from '../../widgets/useWindowEvent';
import BattleManagerContext from '../../app/BattleManagerContext';
import { playerItems, dmItems } from './menuItems';
import { hotkeys } from '../../../hotkeys/hotkeys';
import { ariaKeyShortcuts, hotkeyHint, hotkeyLabel } from '../../../hotkeys/keyCaps';
import AlertDialog from '../../widgets/AlertDialog';
import { useThemeSetting } from '../../../theme/themeSetting';
import { openHelpPanel, useShortcutsAvailable, type HelpPanelName } from '../footer/helpRequest';

type Confirmation = { onNo: () => void; onYes: () => void; message: ReactNode };

export default function BattleMenu({
  playerSession,
  rulesSearchOpen,
  toggleRulesSearch,
}: {
  playerSession?: boolean;
  rulesSearchOpen: boolean;
  toggleRulesSearch: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState<Confirmation | null>(null);
  const battleManager = useContext(BattleManagerContext);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // The hidden file input, held in state so the Load item can open it.
  const [fileSelector, setFileSelector] = useState<HTMLInputElement | null>(null);
  const selectFile = () => fileSelector?.click();
  const [themeSetting, setThemeSetting] = useThemeSetting();
  // The Dungeon Master app provides the battle manager.
  const theme = { setting: themeSetting, set: setThemeSetting };
  const shortcutsAvailable = useShortcutsAvailable();
  const help = {
    shortcutsAvailable,
    // By id: a ref can't be read by a function the items are built with.
    open: (panel: HelpPanelName) =>
      openHelpPanel(panel, document.getElementById('battle-menu-button')),
  };
  const items = playerSession
    ? playerItems(rulesSearchOpen, toggleRulesSearch, theme, help)
    : dmItems(battleManager!, rulesSearchOpen, toggleRulesSearch, selectFile, theme, help);

  const [focusedItem, setFocusedItem] = useNavigableList({
    count: items.length,
    parentRef: wrapperRef,
    onNavigate: () => setOpen(true),
  });
  // After the render that shows the menu: until then its items can't take focus.
  useEffect(() => {
    if (focusedItem === null) return;
    const itemElements = menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]');
    itemElements?.[focusedItem]?.focus();
  }, [focusedItem]);

  const close = () => {
    setOpen(false);
    setFocusedItem(null);
  };

  useAutoClosable({
    wrapperRef,
    onLeave: close,
    onEscape: () => {
      close();
      buttonRef.current?.focus();
    },
  });

  useWindowEvent('keydown', (e) => {
    if (isHotkey(hotkeys.battlebar, e)) buttonRef.current?.focus();
  });

  const ariaExpanded = open ? 'true' : 'false';
  const menuDisplay = open ? 'block' : 'none';
  const toggle = () => setOpen(!open);
  const buttonClass = 'battle-menu--button';
  const buttonClasses = open ? `${buttonClass} ${buttonClass}__open` : buttonClass;

  const clickHandler = (
    onClick: () => void,
    confirm: boolean | undefined,
    message: ReactNode,
    currentItem: number,
  ) => {
    const handleClick = () => {
      setOpen(false);
      onClick();
    };

    if (!confirm) return handleClick();

    setFocusedItem(null);
    return setConfirming({
      onNo: () => {
        setConfirming(null);
        setFocusedItem(currentItem);
      },
      onYes: () => {
        setConfirming(null);
        handleClick();
      },
      message,
    });
  };

  // Right-aligned, and left out of the item's name.
  const keycap = (shortcut: string) => (
    <kbd className="battle-menu--shortcut" aria-hidden="true">
      {hotkeyLabel(shortcut)}
    </kbd>
  );

  // What every item does, whether a plain item or a choice.
  const itemProps = (
    i: number,
    onClick: () => void,
    confirm: boolean | undefined,
    message: ReactNode,
  ) => ({
    className: 'battle-menu--item',
    tabIndex: -1,
    onFocus: () => setFocusedItem(i),
    onClick: () => clickHandler(onClick, confirm, message, i),
    onKeyDown: ({ code }: React.KeyboardEvent) =>
      code === 'Enter' && clickHandler(onClick, confirm, message, i),
  });

  const handleUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files![0];
    battleManager!.loadBattle(file);
  };

  return (
    <div ref={wrapperRef} id="battle-menu-wrapper">
      <button
        type="button"
        aria-label="Battle Menu"
        {...hotkeyHint('Battle Menu', hotkeys.battlebar)}
        aria-expanded={ariaExpanded}
        aria-haspopup="true"
        aria-controls="battle-menu"
        id="battle-menu-button"
        onClick={toggle}
        className={buttonClasses}
        ref={buttonRef}
      >
        <Menu {...iconProps} />
      </button>
      <ul
        ref={menuRef}
        id="battle-menu"
        role="menu"
        aria-labelledby="battle-menu-button"
        style={{ display: menuDisplay }}
        className="battle-menu"
      >
        {items.map((item, i) => {
          const { icon, label, onClick, confirm, message, checked, heading } = item;
          const shortcut = shortcutsAvailable ? item.shortcut : undefined;
          return (
            <Fragment key={label}>
              {heading && (
                <li role="separator" aria-label={heading.label} className="battle-menu--heading">
                  {heading.icon}
                  {heading.label}
                </li>
              )}
              {checked === undefined ? (
                <li
                  role="menuitem"
                  aria-keyshortcuts={shortcut && ariaKeyShortcuts(shortcut)}
                  {...itemProps(i, onClick, confirm, message)}
                >
                  {icon}
                  {label}
                  {shortcut && keycap(shortcut)}
                </li>
              ) : (
                <li
                  role="menuitemradio"
                  aria-checked={checked}
                  {...itemProps(i, onClick, confirm, message)}
                >
                  {icon}
                  {label}
                  {checked && <Check {...iconProps} size={16} className="battle-menu--check" />}
                </li>
              )}
            </Fragment>
          );
        })}
      </ul>
      <input
        data-testid="load-battle"
        type="file"
        className="hidden"
        accept="application/json"
        ref={setFileSelector}
        onChange={handleUpload}
        value=""
      />
      {/* While not confirming, the dialog renders nothing, so its handlers are never called. */}
      <AlertDialog
        show={!!confirming}
        message={confirming?.message}
        onYes={confirming?.onYes ?? (() => {})}
        onNo={confirming?.onNo ?? (() => {})}
      />
    </div>
  );
}
