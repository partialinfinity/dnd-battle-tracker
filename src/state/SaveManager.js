import { useEffect } from 'react';
import FileSystem from '../util/fileSystem';
import { getLocalState, setLocalState } from '../util/localStorage';
import { addError } from './ErrorManager';
import now from '../util/date';
import { isBattleId } from '../sharing/battleId';

function versionCompatibility(version, loadedVersion) {
  const majorVersion = version.split('.')[0];
  const loadedMajorVersion = loadedVersion && loadedVersion.split('.')[0];
  return majorVersion === loadedMajorVersion;
}

const SHARING_STATES = ['notShared', 'sharing', 'suspended'];
const SECRET_PATTERN = /^[0-9a-f]{32}$/;

// A loaded Battle's sharing. The AppSync-era fields are dropped, and a Battle
// without a valid Battle ID and secret (one saved before this sharing) is not
// shared. A file loaded while sharing opens Suspended, so loading never
// publishes to Players; a reload (autoload) carries on as it was.
function loadSharing(loadedState, auto) {
  const { shareEnabled, battleCreated, sharedTimestamp, ...battle } = loadedState;
  const { battleId, battleSecret, sharing } = battle;
  const hasIdentity =
    typeof battleId === 'string' &&
    isBattleId(battleId) &&
    typeof battleSecret === 'string' &&
    SECRET_PATTERN.test(battleSecret);

  if (!hasIdentity || !SHARING_STATES.includes(sharing) || sharing === 'notShared') {
    return {
      ...battle,
      battleId: hasIdentity ? battleId : undefined,
      battleSecret: hasIdentity ? battleSecret : undefined,
      sharing: 'notShared',
    };
  }

  return { ...battle, sharing: !auto && sharing === 'sharing' ? 'suspended' : sharing };
}

function getLoadStateJson(getState) {
  try {
    const storedBattle = getState();
    return JSON.parse(storedBattle);
  } catch {
    return false;
  }
}

function loadState(defaultState, getState, auto) {
  const errorMessage = auto ? 'Cannot autoload battle' : 'Failed to load battle';
  const loadedState = getLoadStateJson(getState);
  if (!loadedState) {
    const errors =
      loadedState === false
        ? addError(defaultState, `${errorMessage}. An unexpected error occured.`)
        : [];
    return {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors,
    };
  }

  const { battleTrackerVersion } = defaultState;
  const { battleTrackerVersion: loadedBattleTrackerVersion } = loadedState;

  const versionsAreCompatible = versionCompatibility(
    battleTrackerVersion,
    loadedBattleTrackerVersion,
  );

  if (!versionsAreCompatible) {
    const loadedVersion = loadedBattleTrackerVersion
      ? `version ${loadedBattleTrackerVersion}`
      : 'a different version';
    const error = `${errorMessage}. The saved battle was from ${loadedVersion} of the battle tracker and is not compatible with the current version, ${battleTrackerVersion}.`;
    const errors = addError(defaultState, error);
    return {
      ...defaultState,
      ariaAnnouncements: ['failed to load battle'],
      errors,
    };
  }

  return {
    ...loadSharing(loadedState, auto),
    errors: [],
    ariaAnnouncements: ['battle loaded'],
    loaded: true,
  };
}

export async function load(state, file) {
  const stateFromFile = await FileSystem.load(file);
  return loadState(state, () => stateFromFile, false);
}

export function autoLoad(defaultState) {
  return loadState(defaultState, getLocalState, true);
}

export function save(state) {
  const { ariaAnnouncements, errors, ...stateToSave } = state;
  const date = new Date(now());
  const dateSuffix = `${date.getDate()}_${date.getMonth()}_${date.getFullYear()}`;
  const timeSuffix = `${date.getHours()}_${date.getMinutes()}_${date.getSeconds()}`;
  const fileSuffix = `${dateSuffix}_${timeSuffix}`;
  const fileContents = JSON.stringify(stateToSave, null, 2);
  FileSystem.save(`dnd_battle_tracker_${fileSuffix}.json`, 'application/json', fileContents);

  const ariaAnnouncement = 'battle saved';
  const newAriaAnnouncements = state.ariaAnnouncements.concat([ariaAnnouncement]);
  return {
    ...state,
    ariaAnnouncements: newAriaAnnouncements,
  };
}

export function useAutoSave({ state, setState }) {
  useEffect(() => {
    const { autoSaveError } = state;
    if (!autoSaveError) {
      try {
        setLocalState(JSON.stringify(state));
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
