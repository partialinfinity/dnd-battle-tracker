import { addAnnouncements } from './announcements';
import { useEffect } from 'react';
import FileSystem from '../util/fileSystem';
import {
  clearSetAside,
  getLocalState,
  getSetAsideReason,
  getSetAsideState,
  setAside,
  setAsideLocalState,
  setLocalState,
} from '../util/localStorage';
import { fitCreatureCount, fitStoredValues, type Fitted } from './fitOlderSave';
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

/**
 * Why a stored Battle can't be used, or the Battle, checked (ADR 0009), with
 * whether fitting an older build's values to this one cut anything (ADR 0012).
 */
type Read =
  | Fitted<SavedBattle>
  | { problem: 'unreadable' | 'damaged' }
  | { problem: 'version'; loadedVersion: unknown };

function readStored(text: string, saveFormatVersion: number): Read {
  const loaded = parsed(text);
  if (!isRecord(loaded)) return { problem: 'unreadable' };
  const current = toCurrentSaveFormat(loaded);
  if (!current || loadedSaveFormat(current) !== saveFormatVersion) {
    return { problem: 'version', loadedVersion: loaded.battleTrackerVersion };
  }
  // The check runs after the conversion and the fitting, so it refuses only
  // what no build of the app wrote.
  const { battle: fitted, shortened } = fitStoredValues(current);
  const battle = readBattle(fitted);
  return battle ? { battle, shortened } : { problem: 'damaged' };
}

const SHORTENED =
  'It was saved by an older version, which let a battle hold more than this one keeps, so the names, notes or creatures past its limits were cut.';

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

/** The Battle, for this build to use and save, fitted to hold at most MAX_CREATURES. */
function loaded(defaultState: Battle, { battle, shortened }: Fitted<SavedBattle>): Fitted<Battle> {
  const { battleTrackerVersion, saveFormatVersion } = defaultState;
  // The next save is written by this build, so the Battle records it.
  const fitted = fitCreatureCount({
    ...battle,
    battleTrackerVersion,
    saveFormatVersion,
    errors: [],
    ariaAnnouncements: ['battle loaded'],
    loaded: true,
  });
  return { battle: fitted.battle, shortened: shortened || fitted.shortened };
}

/**
 * A Battle file, checked: one that fails is refused whole, with an error, and
 * the open Battle stays as it was. One that had to be shortened loads, and
 * says so: the file itself is unchanged.
 */
export async function load(state: Battle, file: Blob) {
  const read = readStored(await FileSystem.load(file), state.saveFormatVersion);
  if (!('battle' in read)) {
    return refused(
      state,
      `Failed to load battle. ${problemText(read, state.battleTrackerVersion, 'file')}`,
    );
  }
  const { battle, shortened } = loaded(state, { ...read, battle: fileSharing(read.battle) });
  if (!shortened) return battle;
  return {
    ...battle,
    errors: addError(
      battle,
      `Battle loaded, shortened to fit. ${SHORTENED} The file is unchanged.`,
    ),
  };
}

/** The autosave, as it reloads: sharing as it was. */
function reloaded(defaultState: Battle, read: Fitted<SavedBattle>) {
  return loaded(defaultState, { ...read, battle: autoLoadSharing(read.battle) });
}

/** An error that offers the Set-aside Battle as a file. */
const setAsideError = (message: string): SetAsideError => ({ type: 'SetAsideError', message });

/** The autosave, shortened to fit, with the Battle as it was set aside to download. */
function shortenedAutoLoad(battle: Battle, stored: string): Battle {
  setAside(stored, 'shortened');
  const error = setAsideError(
    `Battle loaded, shortened to fit. ${SHORTENED} The battle as it was has been set aside.`,
  );
  return { ...battle, errors: addError(battle, error) };
}

/**
 * The Set-aside Battle, back as the autosave, if it was set aside for failing
 * its check, nothing has been added to the empty Battle that replaced it, and
 * it now loads. A release that reads it is the fix for what refused it, so
 * the Battle comes back as it was, sharing on its own link (ADR 0012). One
 * that crashed the app stays aside: it would crash it again.
 */
function restoredSetAside(defaultState: Battle): Battle | null {
  const stored = getSetAsideState();
  const reason = getSetAsideReason();
  // One set aside before #283 has no reason: it failed its check or crashed,
  // and a crash would only show the error page again. One shortened to fit
  // is already the autosave, shortened.
  if (stored === null || reason === 'crashed' || reason === 'shortened') return null;
  const read = readStored(stored, defaultState.saveFormatVersion);
  if (!('battle' in read)) return null;
  const { battle, shortened } = reloaded(defaultState, read);
  if (shortened) return shortenedAutoLoad(battle, stored);
  clearSetAside();
  return battle;
}

/**
 * The autosave, checked. One that fails is moved to the Set-aside Battle, and
 * an empty Battle starts, with an error that offers it as a file. While that
 * empty Battle is still empty, a reload tries the Set-aside Battle again.
 */
export function autoLoad(defaultState: Battle) {
  let stored: string | null;
  try {
    stored = getLocalState();
  } catch {
    // Storage can't be read, so there's nothing to set aside either.
    return refused(defaultState, 'Cannot autoload battle. An unexpected error occured.');
  }
  const read = stored === null ? null : readStored(stored, defaultState.saveFormatVersion);
  const empty = read === null || ('battle' in read && read.battle.creatures.length === 0);
  const restored = empty ? restoredSetAside(defaultState) : null;
  if (restored) return restored;

  if (stored === null || read === null) {
    return { ...defaultState, ariaAnnouncements: ['failed to load battle'] };
  }
  if ('battle' in read) {
    const { battle, shortened } = reloaded(defaultState, read);
    return shortened ? shortenedAutoLoad(battle, stored) : battle;
  }
  setAsideLocalState('refused');
  return refused(
    defaultState,
    setAsideError(
      `Cannot autoload battle. ${problemText(read, defaultState.battleTrackerVersion, 'autosave')} It has been set aside, so a new battle has started.`,
    ),
  );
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
  // It crashed the app, so a reload must never bring it back.
  setAsideLocalState('crashed');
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
