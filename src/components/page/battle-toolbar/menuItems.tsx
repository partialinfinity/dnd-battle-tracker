import React, { type ReactNode, type RefObject } from 'react';
import SaveLoadIcon from '../../icons/SaveLoadIcon';
import ShareIcon from '../../icons/ShareIcon';
import RulesSearchMenuIcon from '../../icons/RulesSearchMenuIcon';
import RemoveIcon from '../../icons/RemoveIcon';
import ThemeIcon from '../../icons/ThemeIcon';
import { themeSettingLabel, type ThemeSetting } from '../../../theme/themeSetting';
import { isSaveLoadSupported } from '../../../state/SaveManager';
import type { BattleManagement } from '../../app/BattleManagerContext';
import type { SharingState } from '../../../domain/types';

/** An item of the battle menu; confirm asks with message before onClick. */
export type MenuItem = {
  icon: ReactNode;
  label: string;
  ref: RefObject<HTMLLIElement | null>;
  onClick: () => void;
  confirm?: boolean;
  message?: ReactNode;
};

const searchRules = (onClick: () => void, rulesSearchOpen: boolean): MenuItem => ({
  icon: <RulesSearchMenuIcon opened={rulesSearchOpen} />,
  label: rulesSearchOpen ? 'Close search' : 'Search rules',
  ref: React.createRef(),
  onClick,
});

// The Offline Download can't share: point the Dungeon Master to the hosted
// app instead. The hosted app, without sharing, says nothing.
const sharingElsewhereItems = (): MenuItem[] => {
  if (!__OFFLINE__) return [];
  const { host } = new URL(__HOSTED_URL__);
  return [
    {
      icon: <ShareIcon enabled={false} />,
      label: `Sharing is available at ${host}`,
      ref: React.createRef(),
      onClick: () => window.open(__HOSTED_URL__, '_blank', 'noopener,noreferrer'),
    },
  ];
};

const shareItem = (
  label: string,
  onClick: () => void,
  enabled: boolean,
  extra: Pick<MenuItem, 'confirm' | 'message'> = {},
): MenuItem => ({
  icon: <ShareIcon enabled={enabled} />,
  label,
  ref: React.createRef(),
  onClick,
  ...extra,
});

const stopSharingItem = (battleManager: BattleManagement) =>
  shareItem('Stop sharing', battleManager.stopSharing, false, {
    confirm: true,
    message: (
      <>
        Are you sure you want to stop sharing the battle?
        <br />
        Its link will stop working for good. Sharing again gives a new link.
      </>
    ),
  });

// Start Sharing when the Battle is not shared, Suspend or Resume while it is.
const sharingItems = (battleManager: BattleManagement, sharing: SharingState) => {
  if (sharing === 'sharing') {
    return [
      shareItem('Suspend sharing', battleManager.suspendSharing, true),
      stopSharingItem(battleManager),
    ];
  }
  if (sharing === 'suspended') {
    return [
      shareItem('Resume sharing', battleManager.resumeSharing, true),
      stopSharingItem(battleManager),
    ];
  }
  return [shareItem('Start sharing', battleManager.startSharing, false)];
};

export const dmItems = (
  battleManager: BattleManagement,
  sharing: SharingState,
  rulesSearchOpen: boolean,
  toggleRulesSearch: () => void,
  selectFile: () => void,
  theme: { setting: ThemeSetting; cycle: () => void },
): MenuItem[] => {
  const shareItems = __SHARING__ ? sharingItems(battleManager, sharing) : sharingElsewhereItems();

  const menuItems1 = [searchRules(toggleRulesSearch, rulesSearchOpen), ...shareItems];

  const saveLoadItems: MenuItem[] = isSaveLoadSupported()
    ? [
        {
          icon: <SaveLoadIcon />,
          label: 'Save battle',
          ref: React.createRef(),
          onClick: battleManager.saveBattle,
        },
        {
          icon: <SaveLoadIcon load />,
          label: 'Load battle',
          ref: React.createRef(),
          onClick: selectFile,
        },
      ]
    : [];

  // Cycles System, Light and Dark; its label shows the current setting.
  const themeItem: MenuItem = {
    icon: <ThemeIcon />,
    label: `Theme: ${themeSettingLabel(theme.setting)}`,
    ref: React.createRef(),
    onClick: theme.cycle,
  };

  const menuItems2: MenuItem[] = [
    themeItem,
    {
      icon: <RemoveIcon />,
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
    },
  ];

  return [...menuItems1, ...saveLoadItems, ...menuItems2];
};

export const playerItems = (rulesSearchOpen: boolean, toggleRulesSearch: () => void) => [
  searchRules(toggleRulesSearch, rulesSearchOpen),
];
