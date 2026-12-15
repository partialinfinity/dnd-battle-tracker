import React, { type ReactNode, type RefObject } from 'react';
import {
  BookOpenText,
  Download,
  Info,
  Keyboard,
  Monitor,
  Moon,
  Sun,
  SunMoon,
  Trash,
  Upload,
} from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import { themeSettingLabel, type ThemeSetting } from '../../../theme/themeSetting';
import { hotkeys } from '../../../hotkeys/hotkeys';
import { isSaveLoadSupported } from '../../../state/SaveManager';
import type { BattleManagement } from '../../app/BattleManagerContext';
import type { HelpPanelName } from '../footer/helpRequest';

/**
 * An item of the battle menu; confirm asks with message before onClick. A
 * choice is a menuitemradio, checked when it is the current one; heading puts
 * a label for its group above it.
 */
export type MenuItem = {
  icon: ReactNode;
  label: string;
  ref: RefObject<HTMLLIElement | null>;
  onClick: () => void;
  confirm?: boolean;
  message?: ReactNode;
  /** The hotkey that does the same, shown beside the label. */
  shortcut?: string;
  checked?: boolean;
  heading?: { icon: ReactNode; label: string };
};

const searchRules = (onClick: () => void, rulesSearchOpen: boolean): MenuItem => ({
  icon: <BookOpenText {...iconProps} />,
  label: rulesSearchOpen ? 'Close search' : 'Search rules',
  ref: React.createRef(),
  onClick,
  shortcut: hotkeys.rulesSearchBar,
});

const themeIcons: Record<ThemeSetting, ReactNode> = {
  system: <Monitor {...iconProps} />,
  light: <Sun {...iconProps} />,
  dark: <Moon {...iconProps} />,
};

// System, Light and Dark, under a Theme heading; the current one is checked.
const themeItems = (theme: { setting: ThemeSetting; set: (setting: ThemeSetting) => void }) =>
  (['system', 'light', 'dark'] as const).map((setting, i): MenuItem => ({
    icon: themeIcons[setting],
    label: `${themeSettingLabel(setting)} theme`,
    ref: React.createRef(),
    onClick: () => theme.set(setting),
    checked: theme.setting === setting,
    heading: i === 0 ? { icon: <SunMoon {...iconProps} />, label: 'Theme' } : undefined,
  }));

type HelpItems = { shortcutsAvailable: boolean; open: (panel: HelpPanelName) => void };

// The footer's two panels. A touch-only device gets no Keyboard shortcuts.
const helpItems = ({ shortcutsAvailable, open }: HelpItems): MenuItem[] => [
  ...(shortcutsAvailable
    ? [
        {
          icon: <Keyboard {...iconProps} />,
          label: 'Keyboard shortcuts',
          ref: React.createRef<HTMLLIElement>(),
          onClick: () => open('shortcuts'),
          shortcut: hotkeys.showShortcuts,
        },
      ]
    : []),
  {
    icon: <Info {...iconProps} />,
    label: 'About D&D Battle Tracker',
    ref: React.createRef(),
    onClick: () => open('about'),
  },
];

export const dmItems = (
  battleManager: BattleManagement,
  rulesSearchOpen: boolean,
  toggleRulesSearch: () => void,
  selectFile: () => void,
  theme: { setting: ThemeSetting; set: (setting: ThemeSetting) => void },
  help: HelpItems,
): MenuItem[] => {
  const saveLoadItems: MenuItem[] = isSaveLoadSupported()
    ? [
        {
          icon: <Download {...iconProps} />,
          label: 'Save battle',
          ref: React.createRef(),
          onClick: battleManager.saveBattle,
        },
        {
          icon: <Upload {...iconProps} />,
          label: 'Load battle',
          ref: React.createRef(),
          onClick: selectFile,
        },
      ]
    : [];

  const resetItem: MenuItem = {
    icon: <Trash {...iconProps} />,
    label: 'Reset battle',
    ref: React.createRef(),
    onClick: battleManager.resetBattle,
    confirm: true,
    message: (
      <>
        Are you sure you want to reset the battle?
        <br />
        This will remove all unlocked creatures and reset all initiative rolls.
      </>
    ),
  };

  return [
    searchRules(toggleRulesSearch, rulesSearchOpen),
    ...saveLoadItems,
    resetItem,
    ...helpItems(help),
    ...themeItems(theme),
  ];
};

/** A Player's menu: the rules, the help panels and the theme. No Dungeon Master tools. */
export const playerItems = (
  rulesSearchOpen: boolean,
  toggleRulesSearch: () => void,
  theme: { setting: ThemeSetting; set: (setting: ThemeSetting) => void },
  help: HelpItems,
): MenuItem[] => [
  searchRules(toggleRulesSearch, rulesSearchOpen),
  ...helpItems(help),
  ...themeItems(theme),
];
