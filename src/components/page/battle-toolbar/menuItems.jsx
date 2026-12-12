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

export const dmItems = (
  battleManager,
  shareEnabled,
  rulesSearchOpen,
  toggleRulesSearch,
  fileSelector,
) => {
  const shareItems = __SHARING__
    ? [
      {
        icon: <ShareIcon enabled={shareEnabled} />,
        label: shareEnabled ? 'Unshare battle' : 'Share battle',
        ref: React.createRef(),
        onClick: battleManager.toggleShare,
      },
    ]
    : sharingElsewhereItems();

  const menuItems1 = [
    searchRules(toggleRulesSearch, rulesSearchOpen),
    ...shareItems,
  ];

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
        onClick: () => fileSelector.current.click(),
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

export const playerItems = (rulesSearchOpen, toggleRulesSearch) => ([
  searchRules(toggleRulesSearch, rulesSearchOpen),
]);
