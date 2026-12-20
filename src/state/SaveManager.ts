import { addAnnouncements } from './announcements';
import { useEffect } from 'react';
import FileSystem from '../util/fileSystem';
import { getLocalState, setLocalState } from '../util/localStorage';
import { addError } from './ErrorManager';
import now from '../util/date';
import { isBattleId } from '../sharing/battleId';
import { isSecret } from '../sharing/secret';
import { loadedSaveFormat, toCurrentSaveFormat } from './saveFormat';
import { clearControl } from './ControlManager';
import type { Battle, SharingState } from '../domain/types';

const SHARING_STATES: unknown[] = ['notShared', 'sharing', 'suspended'] satisfies SharingState[];

// A loaded Battle, without the AppSync-era sharing fields.
function withoutOldSharing(loadedState: Record<string, unknown>): Battle {
  const { shareEnabled, battleCreated, sharedTimestamp, ...rest } = loadedState;
  // A loaded Battle is trusted to have the shape it was saved with.
  return rest as unknown as Battle;
}

// A Battle file may come from someone else, so its link is never trusted: it
// loads not shared, with no Battle ID, secret or Control (ADR 0007).
function fileSharing(loadedState: Record<string, unknown>): Battle {
  return {
    ...clearControl(withoutOldSharing(loadedState)),
    battleId: undefined,
    battleSecret: undefined,
    sharing: 'notShared',
  };
}

// A reload (autoload) carries on as it was, unless the Battle has no valid
// Battle ID and secret (one saved before this sharing).
function autoLoadSharing(loadedState: Record<string, unknown>): Battle {
  const battle = withoutOldSharing(loadedState);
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

  return { ...battle, sharing };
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

  const { battleTrackerVersion, saveFormatVersion } = defaultState;
  const { battleTrackerVersion: loadedBattleTrackerVersion } = loadedState;
  const current = toCurrentSaveFormat(loadedState);

  if (!current || loadedSaveFormat(current) !== saveFormatVersion) {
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

  // The next save is written by this build, so the Battle records it. No Undo
  // line outlives the page, so no removal is kept to put back.
  const { removals: _gone, ...battle } = auto ? autoLoadSharing(current) : fileSharing(current);
  return {
    ...battle,
    battleTrackerVersion,
    saveFormatVersion,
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
