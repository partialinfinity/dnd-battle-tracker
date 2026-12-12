// PROTOTYPE (throwaway, branch prototype/icon-mapping). Never merged.
// The mapping: every current icon, and every new concept the reworked flows need,
// with candidate replacements. The first candidate is the proposal.

export type Candidate = { set: 'lucide' | 'gi' | 'none'; name: string; note?: string };

// universal: the glyph alone is understood (×, +, −, chevrons, ⋯, ☰, ✓)
// metaphor:  the glyph is a guess without its word (Conditions, Notes, Spellcasting…)
// primary:   the one action a screen is for (Next turn, Start, Add Creature)
export type Kind = 'universal' | 'metaphor' | 'primary';

export type Concept = {
  id: string;
  label: string; // visible text / accessible name
  where: string;
  kind: Kind;
  current?: string; // component name in src/components/icons
  candidates: Candidate[];
};

const L = (name: string, note?: string): Candidate => ({ set: 'lucide', name, note });
const G = (name: string, note?: string): Candidate => ({ set: 'gi', name, note });
const NONE = (note: string): Candidate => ({ set: 'none', name: '—', note });

export const CURRENT: Concept[] = [
  { id: 'ac', label: 'AC', where: 'Card header, AC edited in place', kind: 'metaphor', current: 'AcIcon', candidates: [L('Shield'), L('ShieldHalf'), NONE('the text "AC 15" alone')] },
  { id: 'hp', label: 'HP', where: 'Leading glyph of the HP field on the creature toolbar', kind: 'metaphor', current: 'AddHpIcon', candidates: [L('Heart'), L('HeartPulse'), NONE('field label "HP" alone')] },
  { id: 'notes', label: 'Notes', where: 'Creature toolbar', kind: 'metaphor', current: 'AddNoteIcon', candidates: [L('NotebookPen'), L('StickyNote'), L('ScrollText')] },
  { id: 'select', label: 'Select', where: 'Checkbox on the card header (Checked + Unchecked)', kind: 'universal', current: 'CheckedIcon', candidates: [NONE('native checkbox, styled with accent-color'), L('SquareCheck'), L('Check')] },
  { id: 'unchecked', label: 'Not selected', where: 'Checkbox on the card header', kind: 'universal', current: 'UncheckedIcon', candidates: [NONE('native checkbox'), L('Square')] },
  { id: 'expand', label: 'Expand', where: 'Card disclosure (Expand + Collapse)', kind: 'universal', current: 'ExpandIcon', candidates: [L('ChevronDown'), L('ChevronsUpDown')] },
  { id: 'collapse', label: 'Collapse', where: 'Card disclosure', kind: 'universal', current: 'CollapseIcon', candidates: [L('ChevronUp'), L('ChevronsUpDown')] },
  { id: 'conditions', label: 'Conditions', where: 'Creature toolbar, selection bar', kind: 'metaphor', current: 'ConditionsIcon', candidates: [L('Activity'), G('spiral-bloom', 'dizzy spiral'), G('fizzing-flask'), L('Tags')] },
  { id: 'confirm', label: 'Confirm', where: 'Alert dialog', kind: 'universal', current: 'ConfirmIcon', candidates: [L('Check'), L('CircleCheck'), NONE('text button "Confirm"')] },
  { id: 'more', label: 'More', where: 'Creature toolbar (was Settings)', kind: 'universal', current: 'CreatureMenuIcon', candidates: [L('Ellipsis'), L('EllipsisVertical'), L('Settings2')] },
  { id: 'close', label: 'Close', where: 'Dialogs, errors, tool fields, spell list', kind: 'universal', current: 'CrossIcon', candidates: [L('X')] },
  { id: 'initiative', label: 'Initiative', where: 'Card header field; Expander', kind: 'metaphor', current: 'InitiativeIcon', candidates: [L('Swords'), L('Hourglass'), G('crossed-swords'), NONE('text "Init" alone')] },
  { id: 'down', label: 'Down', where: 'HP menu: Down (was Kill)', kind: 'metaphor', current: 'KillStabilizeIcon', candidates: [L('HeartCrack'), G('broken-heart'), L('Skull', 'reads as dead: avoid')] },
  { id: 'stabilize', label: 'Stabilize', where: 'HP menu: Stabilize', kind: 'metaphor', current: 'KillStabilizeIcon', candidates: [L('HeartPulse'), L('Activity')] },
  { id: 'loading', label: 'Loading', where: 'App loading', kind: 'universal', current: 'LoadingIcon', candidates: [L('LoaderCircle')] },
  { id: 'lock', label: 'Lock', where: 'More menu: Lock / Unlock (stops removal)', kind: 'metaphor', current: 'LockedIcon', candidates: [L('Lock')] },
  { id: 'unlock', label: 'Unlock', where: 'More menu', kind: 'metaphor', current: 'UnlockedIcon', candidates: [L('LockOpen')] },
  { id: 'minus', label: 'Damage', where: 'HP field −', kind: 'universal', current: 'MinusIcon', candidates: [L('Minus')] },
  { id: 'monster', label: 'Search SRD monsters', where: 'Create row: name field', kind: 'metaphor', current: 'MonsterSearchIcon', candidates: [G('dragon-head'), L('Search'), G('spiked-dragon-head'), G('monster-grasp')] },
  { id: 'battlemenu', label: 'Battle menu', where: 'Battle toolbar', kind: 'universal', current: 'OptionsMenuIcon', candidates: [L('Menu'), L('EllipsisVertical')] },
  { id: 'next', label: 'Next turn', where: 'Battle toolbar, the one filled button', kind: 'primary', current: 'PageNavigationIcon', candidates: [L('ArrowRight'), L('StepForward'), L('ChevronRight')] },
  { id: 'remove', label: 'Remove', where: 'More menu, notes, selection bar, Clear battle', kind: 'metaphor', current: 'RemoveIcon', candidates: [L('Trash'), L('X')] },
  { id: 'rolleach', label: 'Roll for each', where: 'Create row "More options": HP and initiative toggles (Each + Group)', kind: 'metaphor', current: 'RollEachIcon', candidates: [NONE('labelled switch, no icon'), L('Dices'), G('rolling-dices')] },
  { id: 'rollgroup', label: 'Roll as a group', where: 'Create row "More options"', kind: 'metaphor', current: 'RollGroupIcon', candidates: [NONE('the switch off-state'), G('dice-twenty-faces-twenty')] },
  { id: 'rulessearch', label: 'Search', where: 'Rules search field', kind: 'universal', current: 'RulesSearchIcon', candidates: [L('Search')] },
  { id: 'rules', label: 'Rules search', where: 'Battle menu', kind: 'metaphor', current: 'RulesSearchMenuIcon', candidates: [L('BookOpenText'), L('BookOpen')] },
  { id: 'save', label: 'Save battle', where: 'Battle menu (Save and Load split)', kind: 'metaphor', current: 'SaveLoadIcon', candidates: [L('Download'), L('Save')] },
  { id: 'load', label: 'Load battle', where: 'Battle menu', kind: 'metaphor', current: 'SaveLoadIcon', candidates: [L('Upload'), L('FolderOpen')] },
  { id: 'hpshown', label: 'HP shown to Players', where: 'HP menu (was Share HP)', kind: 'metaphor', current: 'ShareHitPointsIcon', candidates: [L('Eye', 'same glyph as Shown to, inside the HP menu'), L('HeartHandshake')] },
  { id: 'shown', label: 'Shown to Players', where: 'More menu, selection bar (was Share / Unshare)', kind: 'metaphor', current: 'ShareIcon', candidates: [L('Eye'), L('Users')] },
  { id: 'share', label: 'Share', where: 'Battle toolbar sharing button (also ShareIcon)', kind: 'metaphor', current: 'ShareIcon', candidates: [L('Radio'), L('Share2'), L('Link')] },
  { id: 'spells', label: 'Spellcasting', where: 'Creature toolbar', kind: 'metaphor', current: 'SpellcastingIcon', candidates: [L('WandSparkles'), L('Sparkles'), L('Wand')] },
  { id: 'start', label: 'Start battle', where: 'Battle toolbar in round 0, Welcome', kind: 'primary', current: 'StartBattleIcon', candidates: [L('Swords'), L('Play'), G('crossed-swords')] },
  { id: 'statblock', label: 'Stat block', where: 'Card header link (opens D&D Beyond / SRD)', kind: 'metaphor', current: 'StatBlockIcon', candidates: [L('ScrollText'), L('BookOpen'), L('ExternalLink')] },
];

export const NEW: Concept[] = [
  { id: 'hidden', label: 'Hidden from Players', where: 'More menu, card header marker', kind: 'metaphor', candidates: [L('EyeOff')] },
  { id: 'heal', label: 'Heal', where: 'HP field +', kind: 'universal', candidates: [L('Plus')] },
  { id: 'roll', label: 'Roll', where: 'Dice button in HP / initiative fields', kind: 'metaphor', candidates: [G('dice-twenty-faces-twenty'), L('Dices')] },
  { id: 'rollrest', label: 'Roll the rest', where: 'Round 0 bar', kind: 'metaphor', candidates: [G('dice-twenty-faces-twenty'), L('Dices'), G('rolling-dices')] },
  { id: 'tieup', label: 'Move up (tie)', where: 'Initiative ties, round 0', kind: 'universal', candidates: [L('ChevronUp'), L('ArrowUpDown', 'one button, two directions')] },
  { id: 'tiedown', label: 'Move down (tie)', where: 'Initiative ties, round 0', kind: 'universal', candidates: [L('ChevronDown')] },
  { id: 'add', label: 'Add Creature', where: 'Create row, "+ Add Creature" from round 1', kind: 'primary', candidates: [L('Plus'), L('UserPlus')] },
  { id: 'alias', label: 'Alias', where: 'Create row "More options", card header marker', kind: 'metaphor', candidates: [L('Drama', 'theatre masks'), L('Tags')] },
  { id: 'clearsel', label: 'Clear selection', where: 'Selection bar', kind: 'universal', candidates: [L('X')] },
  { id: 'theme', label: 'Theme', where: 'Battle menu item: System / Light / Dark', kind: 'metaphor', candidates: [L('SunMoon', 'one glyph for the item; Monitor / Sun / Moon on its choices'), L('Monitor')] },
  { id: 'live', label: 'Live', where: 'Sharing button: sharing', kind: 'metaphor', candidates: [L('Radio')] },
  { id: 'suspended', label: 'Suspended', where: 'Sharing button and popover', kind: 'metaphor', candidates: [L('Pause')] },
  { id: 'problem', label: 'Sharing problem', where: 'Sharing button, notice bar', kind: 'metaphor', candidates: [L('TriangleExclamationPoint'), L('CircleExclamationPoint')] },
  { id: 'copy', label: 'Copy link', where: 'Sharing popover', kind: 'metaphor', candidates: [L('Copy')] },
  { id: 'stop', label: 'Stop Sharing', where: 'Sharing popover', kind: 'metaphor', candidates: [L('CircleStop')] },
  { id: 'info', label: 'Info', where: 'Battle menu: Info box', kind: 'universal', candidates: [L('Info')] },
  { id: 'pips', label: 'Spell slot', where: 'Spell-slot pips', kind: 'universal', candidates: [NONE('CSS dots: filled = available, ring = spent')] },
];

export const ALL = [...CURRENT, ...NEW];
