import React, { type ReactNode, type RefObject } from 'react';
import { BookOpenText, Download, Monitor, Moon, Sun, SunMoon, Trash, Upload } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import { themeSettingLabel, type ThemeSetting } from '../../../theme/themeSetting';
import { isSaveLoadSupported } from '../../../state/SaveManager';
import type { BattleManagement } from '../../app/BattleManagerContext';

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
  checked?: boolean;
  heading?: { icon: ReactNode; label: string };
};

const searchRules = (onClick: () => void, rulesSearchOpen: boolean): MenuItem => ({
  icon: <BookOpenText {...iconProps} />,
  label: rulesSearchOpen ? 'Close search' : 'Search rules',
  ref: React.createRef(),
  onClick,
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

export const dmItems = (
  battleManager: BattleManagement,
  rulesSearchOpen: boolean,
  toggleRulesSearch: () => void,
  selectFile: () => void,
  theme: { setting: ThemeSetting; set: (setting: ThemeSetting) => void },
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
    ...themeItems(theme),
  ];
};

export const playerItems = (rulesSearchOpen: boolean, toggleRulesSearch: () => void) => [
  searchRules(toggleRulesSearch, rulesSearchOpen),
];
