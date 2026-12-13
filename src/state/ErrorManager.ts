import type { Battle, BattleError } from '../domain/types';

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
