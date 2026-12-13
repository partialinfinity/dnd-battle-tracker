import React, { type ReactNode, type RefObject } from 'react';
import {
  BookOpenText,
  CircleStop,
  Download,
  Pause,
  Radio,
  SunMoon,
  Trash,
  Upload,
} from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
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
  icon: <BookOpenText {...iconProps} />,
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
      icon: <Radio {...iconProps} />,
      label: `Sharing is available at ${host}`,
      ref: React.createRef(),
      onClick: () => window.open(__HOSTED_URL__, '_blank', 'noopener,noreferrer'),
    },
  ];
};

const shareItem = (
  label: string,
  onClick: () => void,
  icon: ReactNode,
  extra: Pick<MenuItem, 'confirm' | 'message'> = {},
): MenuItem => ({
  icon,
  label,
  ref: React.createRef(),
  onClick,
  ...extra,
});

const stopSharingItem = (battleManager: BattleManagement) =>
  shareItem('Stop sharing', battleManager.stopSharing, <CircleStop {...iconProps} />, {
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
      shareItem('Suspend sharing', battleManager.suspendSharing, <Pause {...iconProps} />),
      stopSharingItem(battleManager),
    ];
  }
  if (sharing === 'suspended') {
    return [
      shareItem('Resume sharing', battleManager.resumeSharing, <Radio {...iconProps} />),
      stopSharingItem(battleManager),
    ];
  }
  return [shareItem('Start sharing', battleManager.startSharing, <Radio {...iconProps} />)];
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

  // Cycles System, Light and Dark; its label shows the current setting.
  const themeItem: MenuItem = {
    icon: <SunMoon {...iconProps} />,
    label: `Theme: ${themeSettingLabel(theme.setting)}`,
    ref: React.createRef(),
    onClick: theme.cycle,
  };

  const menuItems2: MenuItem[] = [
    themeItem,
    {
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
    },
  ];

  return [...menuItems1, ...saveLoadItems, ...menuItems2];
};

export const playerItems = (rulesSearchOpen: boolean, toggleRulesSearch: () => void) => [
  searchRules(toggleRulesSearch, rulesSearchOpen),
];
