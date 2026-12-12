import type { Battle, BattleError, InitiativeError } from '../domain/types';

export function findCreatureWithError(state: Pick<Battle, 'errors'>) {
  const initiativeError = state.errors?.find(
    (error): error is InitiativeError =>
      typeof error === 'object' && error.type === 'InitiativeError',
  );
  const creatureId = initiativeError?.context;
  return creatureId !== undefined ? creatureId : null;
}

export function battleHasErrors(state: Pick<Battle, 'errors'>) {
  return state.errors?.length > 0;
}

export function addError(state: Pick<Battle, 'errors'>, errorToAdd: BattleError) {
  const errorExists = state.errors.find(
    (error) =>
      error === errorToAdd || (typeof errorToAdd === 'object' && error === errorToAdd.message),
  );

  if (errorExists) {
    return state.errors;
  }

  return state.errors.concat(errorToAdd);
}

export function dismissErrors(state: Battle): Battle {
  return {
    ...state,
    errors: [],
  };
}

export function updateErrors(state: Battle, errorToAdd: BattleError): Battle {
  const errors = addError(state, errorToAdd);
  return { ...state, errors };
}

export function addInitiativeError(
  state: Battle,
  creatureName: string,
  creatureId: number,
): Battle {
  const message = `Cannot continue battle; ${creatureName} has no initiative.`;
  const ariaAnnouncements = state.ariaAnnouncements.concat(message);
  const error: InitiativeError = {
    type: 'InitiativeError',
    context: creatureId,
    message,
  };
  return { ...state, errors: [error], ariaAnnouncements };
}
