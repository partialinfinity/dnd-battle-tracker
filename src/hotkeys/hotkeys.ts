export const hotkeys = {
  nextInitiative: 'mod+shift+.',
  previousInitiative: 'mod+shift+,',
  rulesSearchBar: 'mod+shift+f',
  createCreature: 'alt+shift+k',
  battlebar: 'alt+shift+l',
  healCreature: 'shift+enter',
  damageCreature: 'enter',
  dropdownNavDown: 'down',
  dropdownNavUp: 'up',
  dropdownNavOpen: 'alt+down',
  dropdownEscape: 'esc',
  removeNote: 'delete',
  removeNoteAlt: 'backspace',
  // A character rather than a key combination, so it's matched on event.key.
  showShortcuts: '?',
};

/** A line of the shortcuts panel. Any one of its keys does what it says. */
export type ShortcutRow = { keys: string[]; description: string };

export type ShortcutGroup = {
  name: 'Turns' | 'Creatures' | 'Menus';
  rows: ShortcutRow[];
};

const row = (description: string, ...keys: string[]): ShortcutRow => ({ keys, description });

const rulesSearchBar = row('Search rules on D&D Beyond', hotkeys.rulesSearchBar);
const battlebar = row('Move to the battle menu', hotkeys.battlebar);
const showShortcuts = row('Show this list', hotkeys.showShortcuts);

export const shortcutGroups: ShortcutGroup[] = [
  {
    name: 'Turns',
    rows: [
      row('Next turn', hotkeys.nextInitiative),
      row('Previous turn', hotkeys.previousInitiative),
    ],
  },
  {
    name: 'Creatures',
    rows: [
      row('Move to the Add Creature form', hotkeys.createCreature),
      row("Damage by the HP field's amount", hotkeys.damageCreature),
      row("Heal by the HP field's amount", hotkeys.healCreature),
      row('Remove a note in the Notes list', hotkeys.removeNote, hotkeys.removeNoteAlt),
    ],
  },
  {
    name: 'Menus',
    rows: [
      battlebar,
      rulesSearchBar,
      row('Open a dropdown', hotkeys.dropdownNavOpen),
      row('Move through a dropdown', hotkeys.dropdownNavUp, hotkeys.dropdownNavDown),
      row('Close a dropdown or panel', hotkeys.dropdownEscape),
      showShortcuts,
    ],
  },
];

export const playerSessionShortcutGroups: ShortcutGroup[] = [
  { name: 'Menus', rows: [battlebar, rulesSearchBar, showShortcuts] },
];
