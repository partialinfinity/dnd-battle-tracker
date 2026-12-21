import { addAnnouncements } from './announcements';
import { useEffect } from 'react';
import FileSystem from '../util/fileSystem';
import {
  getLocalState,
  getSetAsideState,
  setAsideLocalState,
  setLocalState,
} from '../util/localStorage';
import { addError } from './ErrorManager';
import now from '../util/date';
import { isBattleId } from '../sharing/battleId';
import { isSecret } from '../sharing/secret';
import { loadedSaveFormat, toCurrentSaveFormat } from './saveFormat';
import { clearControl } from './ControlManager';
import { readBattle } from '../domain/battleSchema';
import type { Battle, SavedBattle, SetAsideError, UnsavedField } from '../domain/types';

// A Battle file may come from someone else, so its link is never trusted: it
// loads not shared, with no Battle ID, secret or Control (ADR 0007).
function fileSharing(loaded: SavedBattle): SavedBattle {
  return {
    ...clearControl(loaded),
    battleId: undefined,
    battleSecret: undefined,
    sharing: 'notShared',
  };
}

// A reload (autoload) carries on as it was, unless the Battle has no valid
// Battle ID and secret (one saved before this sharing).
function autoLoadSharing(battle: SavedBattle): SavedBattle {
  const { battleId, battleSecret, sharing } = battle;
  const hasIdentity =
    typeof battleId === 'string' &&
    isBattleId(battleId) &&
    typeof battleSecret === 'string' &&
    isSecret(battleSecret);

  if (!hasIdentity || sharing === 'notShared') {
    return {
      ...battle,
      battleId: hasIdentity ? battleId : undefined,
      battleSecret: hasIdentity ? battleSecret : undefined,
      sharing: 'notShared',
    };
  }

  return { ...battle, sharing };
}

function parsed(text: string | null): unknown {
  try {
    return JSON.parse(text as string);
  } catch {
    return undefined;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Why a stored Battle can't be used, or the Battle, checked (ADR 0009). */
type Read =
  | { battle: SavedBattle }
  | { problem: 'unreadable' | 'damaged' }
  | { problem: 'version'; loadedVersion: unknown };

function readStored(text: string, saveFormatVersion: number): Read {
  const loaded = parsed(text);
  if (!isRecord(loaded)) return { problem: 'unreadable' };
  const current = toCurrentSaveFormat(loaded);
  if (!current || loadedSaveFormat(current) !== saveFormatVersion) {
    return { problem: 'version', loadedVersion: loaded.battleTrackerVersion };
  }
  // The check runs after the conversion (saveFormat.ts), which also turns an
  // older build's text Armor Class into a number. There's no other repair.
  const battle = readBattle(current);
  return battle ? { battle } : { problem: 'damaged' };
}

/** The Battle as it was, or an empty one, with the error. */
function refused(battle: Battle, error: Battle['errors'][number]): Battle {
  return {
    ...battle,
    ariaAnnouncements: ['failed to load battle'],
    errors: addError(battle, error),
  };
}

function problemText(
  read: Exclude<Read, { battle: SavedBattle }>,
  battleTrackerVersion: string,
  from: 'file' | 'autosave',
) {
  if (read.problem === 'version') {
    const loadedVersion = read.loadedVersion
      ? `version ${read.loadedVersion}`
      : 'a different version';
    return `The saved battle was from ${loadedVersion} of the battle tracker and is not compatible with the current version, ${battleTrackerVersion}.`;
  }
  if (from === 'file') return 'The file is damaged, or is not a Battle file.';
  return read.problem === 'unreadable'
    ? 'An unexpected error occured.'
    : 'The saved battle is damaged.';
}

function loaded(defaultState: Battle, battle: SavedBattle): Battle {
  const { battleTrackerVersion, saveFormatVersion } = defaultState;
  // The next save is written by this build, so the Battle records it.
  return {
    ...battle,
    battleTrackerVersion,
    saveFormatVersion,
    errors: [],
    ariaAnnouncements: ['battle loaded'],
    loaded: true,
  };
}

/**
 * A Battle file, checked: one that fails is refused whole, with an error, and
 * the open Battle stays as it was.
 */
export async function load(state: Battle, file: Blob) {
  const read = readStored(await FileSystem.load(file), state.saveFormatVersion);
  if ('battle' in read) return loaded(state, fileSharing(read.battle));
  return refused(
    state,
    `Failed to load battle. ${problemText(read, state.battleTrackerVersion, 'file')}`,
  );
}

/**
 * The autosave, checked. One that fails is moved to the Set-aside Battle, and
 * an empty Battle starts, with an error that offers it as a file.
 */
export function autoLoad(defaultState: Battle) {
  let stored: string | null;
  try {
    stored = getLocalState();
  } catch {
    // Storage can't be read, so there's nothing to set aside either.
    return refused(defaultState, 'Cannot autoload battle. An unexpected error occured.');
  }
  if (stored === null) return { ...defaultState, ariaAnnouncements: ['failed to load battle'] };
  const read = readStored(stored, defaultState.saveFormatVersion);
  if ('battle' in read) return loaded(defaultState, autoLoadSharing(read.battle));
  setAsideLocalState();
  const error: SetAsideError = {
    type: 'SetAsideError',
    message: `Cannot autoload battle. ${problemText(read, defaultState.battleTrackerVersion, 'autosave')} It has been set aside, so a new battle has started.`,
  };
  return refused(defaultState, error);
}

/** A Battle as it is written to a file or the autosave: never what is kept only for the screen. */
export function toSaved({
  ariaAnnouncements: _a,
  errors: _e,
  loaded: _l,
  autoSaveError: _s,
  removals: _r,
  ...saved
}: Battle): SavedBattle {
  return saved satisfies Omit<Battle, UnsavedField>;
}

function fileName(kind = '') {
  const date = new Date(now());
  const dateSuffix = `${date.getDate()}_${date.getMonth()}_${date.getFullYear()}`;
  const timeSuffix = `${date.getHours()}_${date.getMinutes()}_${date.getSeconds()}`;
  return `dnd_battle_tracker_${kind}${dateSuffix}_${timeSuffix}.json`;
}

/** Downloads the Set-aside Battle as a file, as it was stored. */
export function downloadSetAsideBattle() {
  const stored = getSetAsideState();
  if (stored !== null) FileSystem.save(fileName('set_aside_'), 'application/json', stored);
}

/** Downloads the autosave as a file, as it is stored: the error page's way out. */
export function downloadAutoSave() {
  const stored = getLocalState();
  if (stored !== null) FileSystem.save(fileName('autosave_'), 'application/json', stored);
}

/** Sets the autosave aside, so the next load starts an empty Battle. */
export function setAsideAutoSave() {
  setAsideLocalState();
}

export function save(state: Battle): Battle {
  const fileContents = JSON.stringify(toSaved(state), null, 2);
  FileSystem.save(fileName(), 'application/json', fileContents);

  const ariaAnnouncement = 'battle saved';
  const newAriaAnnouncements = addAnnouncements(state.ariaAnnouncements, [ariaAnnouncement]);
  return {
    ...state,
    ariaAnnouncements: newAriaAnnouncements,
  };
}

export function useAutoSave({
  state,
  setState,
}: {
  state: Battle;
  setState: (state: Battle) => void;
}) {
  useEffect(() => {
    const { autoSaveError } = state;
    if (!autoSaveError) {
      try {
        setLocalState(JSON.stringify(toSaved(state)));
      } catch {
        const errors = addError(
          state,
          'An error occurred while autosaving the battle. Autosaving will be disabled until the page is reloaded.',
        );
        setState({ ...state, errors, autoSaveError: true });
        window.onbeforeunload = () => true;
      }
    }
  }, [state, setState]);
}

export function isSaveLoadSupported() {
  return FileSystem.isSaveSupported();
}
