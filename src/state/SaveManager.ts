import { useEffect } from 'react';
import FileSystem from '../util/fileSystem';
import { getLocalState, setLocalState } from '../util/localStorage';
import { addError } from './ErrorManager';
import now from '../util/date';
import { isBattleId, isSecret } from '../sharing/battleId';
import type { Battle, SharingState } from '../domain/types';

function versionCompatibility(version: string, loadedVersion: unknown) {
  const majorVersion = version.split('.')[0];
  const loadedMajorVersion = typeof loadedVersion === 'string' && loadedVersion.split('.')[0];
  return majorVersion === loadedMajorVersion;
}

const SHARING_STATES: unknown[] = ['notShared', 'sharing', 'suspended'] satisfies SharingState[];

// A loaded Battle's sharing. The AppSync-era fields are dropped, and a Battle
// without a valid Battle ID and secret (one saved before this sharing) is not
// shared. A file loaded while sharing opens Suspended, so loading never
// publishes to Players; a reload (autoload) carries on as it was.
function loadSharing(loadedState: Record<string, unknown>, auto: boolean): Battle {
  // The AppSync-era fields are taken out so the rest can be kept.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { shareEnabled, battleCreated, sharedTimestamp, ...rest } = loadedState;
  // A loaded Battle is trusted to have the shape it was saved with.
  const battle = rest as unknown as Battle;
  const { battleId, battleSecret, sharing } = battle;
  const hasIdentity =
    typeof battleId === 'string' &&
    isBattleId(battleId) &&
    typeof battleSecret === 'string' &&
    isSecret(battleSecret);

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

function getLoadStateJson(getState: () => string | null) {
  try {
    const storedBattle = getState();
    return JSON.parse(storedBattle as string);
  } catch {
    return false;
  }
}

function loadState(defaultState: Battle, getState: () => string | null, auto: boolean): Battle {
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

export async function load(state: Battle, file: Blob) {
  const stateFromFile = await FileSystem.load(file);
  return loadState(state, () => stateFromFile, false);
}

export function autoLoad(defaultState: Battle) {
  return loadState(defaultState, getLocalState, true);
}

export function save(state: Battle): Battle {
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
