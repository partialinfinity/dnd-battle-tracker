import { useRef, useState, useContext, useEffect } from 'react';
import isHotkey from 'is-hotkey';
import { Menu } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import useNavigableList from '../../widgets/useNavigableList';
import useAutoClosable from '../../widgets/useAutoClosable';
import BattleManagerContext from '../../app/BattleManagerContext';
import { playerItems, dmItems } from './menuItems';
import type { SharingState } from '../../../domain/types';
import type { ReactNode } from 'react';

type Confirmation = { onNo: () => void; onYes: () => void; message: ReactNode };
import { hotkeys } from '../../../hotkeys/hotkeys';
import AlertDialog from '../../widgets/AlertDialog';
import { useThemeSetting } from '../../../theme/themeSetting';

export default function BattleMenu({
  playerSession,
  sharing,
  rulesSearchOpen,
  toggleRulesSearch,
}: {
  playerSession?: boolean;
  sharing?: SharingState;
  rulesSearchOpen: boolean;
  toggleRulesSearch: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState<Confirmation | null>(null);
  const battleManager = useContext(BattleManagerContext);
  const parentRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // The hidden file input, held in state so the Load item can open it.
  const [fileSelector, setFileSelector] = useState<HTMLInputElement | null>(null);
  const selectFile = () => fileSelector?.click();
  const [themeSetting, cycleThemeSetting] = useThemeSetting();
  // The Dungeon Master app provides the battle manager and the sharing state.
  const items = playerSession
    ? playerItems(rulesSearchOpen, toggleRulesSearch)
    : dmItems(battleManager!, sharing!, rulesSearchOpen, toggleRulesSearch, selectFile, {
        setting: themeSetting,
        cycle: cycleThemeSetting,
      });

  const [_, setFocusedItem] = useNavigableList({
    items,
    parentRef,
    autoManageFocus: true,
    onNavigate: () => !open && setOpen(true),
  });

  const wrapperId = 'battle-menu-wrapper';
  const close = () => {
    setOpen(false);
    setFocusedItem(null);
  };
  const onEscapeToClose = () => {
    close();
    buttonRef.current?.focus();
  };

  useAutoClosable({
    wrapperId,
    onClickToClose: close,
    onTabToClose: close,
    onEscapeToClose,
  });

  const hotKeyHandler = (e: KeyboardEvent) => {
    if (isHotkey(hotkeys.battlebar, e)) buttonRef.current?.focus();
  };

  useEffect(() => {
    window.addEventListener('keydown', hotKeyHandler);
    return () => window.removeEventListener('keydown', hotKeyHandler);
  }, []);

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

  const handleUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files![0];
    battleManager!.loadBattle(file);
  };

  return (
    <div ref={parentRef} id={wrapperId}>
      <button
        type="button"
        aria-label="Battle Menu"
        title="Battle Menu"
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
        id="battle-menu"
        role="menu"
        aria-labelledby="battle-menu-button"
        style={{ display: menuDisplay }}
        className="battle-menu"
      >
        {items.map(({ icon, label, ref, onClick, confirm, message }, i) => (
          <li
            ref={ref}
            key={label}
            role="menuitem"
            className="battle-menu--item"
            tabIndex={-1}
            onFocus={() => setFocusedItem(i)}
            onClick={() => clickHandler(onClick, confirm, message, i)}
            onKeyDown={({ code }) => code === 'Enter' && clickHandler(onClick, confirm, message, i)}
          >
            {icon}
            {label}
          </li>
        ))}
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
