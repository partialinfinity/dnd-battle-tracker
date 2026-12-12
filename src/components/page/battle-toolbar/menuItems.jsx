import React from 'react';
import SaveLoadIcon from '../../icons/SaveLoadIcon';
import ShareIcon from '../../icons/ShareIcon';
import RulesSearchMenuIcon from '../../icons/RulesSearchMenuIcon';
import RemoveIcon from '../../icons/RemoveIcon';
import { isSaveLoadSupported } from '../../../state/SaveManager';

const searchRules = (onClick, rulesSearchOpen) => ({
  icon: <RulesSearchMenuIcon opened={rulesSearchOpen} />,
  label: rulesSearchOpen ? 'Close search' : 'Search rules',
  ref: React.createRef(),
  onClick,
});

// The Offline Download can't share: point the Dungeon Master to the hosted
// app instead. The hosted app, without sharing, says nothing.
const sharingElsewhereItems = () => {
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

const shareItem = (label, onClick, enabled, extra = {}) => ({
  icon: <ShareIcon enabled={enabled} />,
  label,
  ref: React.createRef(),
  onClick,
  ...extra,
});

const stopSharingItem = (battleManager) =>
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
const sharingItems = (battleManager, sharing) => {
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

export const dmItems = (battleManager, sharing, rulesSearchOpen, toggleRulesSearch, selectFile) => {
  const shareItems = __SHARING__ ? sharingItems(battleManager, sharing) : sharingElsewhereItems();

  const menuItems1 = [searchRules(toggleRulesSearch, rulesSearchOpen), ...shareItems];

  const saveLoadItems = isSaveLoadSupported()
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

  const menuItems2 = [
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

export const playerItems = (rulesSearchOpen, toggleRulesSearch) => [
  searchRules(toggleRulesSearch, rulesSearchOpen),
];
