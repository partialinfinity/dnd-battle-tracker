import type { Battle, InitiativeError } from '../domain/types';
import defaultState from '../../test/fixtures/battle';
import { battleHasErrors, addError, dismissErrors, updateErrors } from './ErrorManager';

describe('battleHasErrors', () => {
  test('returns true if the battle has errors', () => {
    const state: Battle = {
      ...defaultState,
      errors: ['one'],
    };
    const result = battleHasErrors(state);
    expect(result).toBe(true);
  });

  test('returns false if the battle has no errors', () => {
    const state: Battle = {
      ...defaultState,
      errors: [],
    };
    const result = battleHasErrors(state);
    expect(result).toBe(false);
  });

  test('returns false if errors does not exist', () => {
    const state: Battle = {
      ...defaultState,
      errors: undefined as unknown as Battle['errors'],
    };
    const result = battleHasErrors(state);
    expect(result).toBe(false);
  });
});

describe('addError', () => {
  test('adds a new error', () => {
    const state: Battle = {
      ...defaultState,
      errors: ['one', 'two', 'three'],
    };

    const result = addError(state, 'four');
    const expectedErrors = ['one', 'two', 'three', 'four'];
    expect(result).toEqual(expectedErrors);
  });

  test('does not add an error if it exists', () => {
    const errors = ['one', 'two', 'three'];
    const state: Battle = {
      ...defaultState,
      errors,
    };

    const result = addError(state, 'three');
    expect(result).toEqual(errors);
  });

  test('adds a new error with context', () => {
    const state: Battle = {
      ...defaultState,
      errors: ['one', 'two', 'three'],
    };

    const error: InitiativeError = {
      type: 'InitiativeError',
      context: 0,
      message: 'error',
    };
    const result = addError(state, error);
    const expectedErrors = ['one', 'two', 'three', error];
    expect(result).toEqual(expectedErrors);
  });

  test('does not add an error with context if it already exists as a simple error', () => {
    const state: Battle = {
      ...defaultState,
      errors: ['one', 'two', 'three'],
    };

    const error: InitiativeError = {
      type: 'InitiativeError',
      context: 0,
      message: 'three',
    };
    const result = addError(state, error);
    expect(result).toEqual(state.errors);
  });

  test('does not add an error with context if it already exists', () => {
    const error: InitiativeError = {
      type: 'InitiativeError',
      context: 0,
      message: 'three',
    };
    const state: Battle = {
      ...defaultState,
      errors: ['one', 'two', error],
    };
    const result = addError(state, error);
    expect(result).toEqual(state.errors);
  });
});

describe('dismissErrors', () => {
  it('resets errors to an empty array', () => {
    const state: Battle = {
      ...defaultState,
      errors: ['one', 'two', 'three'],
    };

    const result = dismissErrors(state);
    expect(result).toEqual(defaultState);
  });

  it('does nothing if there are no errors', () => {
    const result = dismissErrors(defaultState);
    expect(result).toEqual(defaultState);
  });
});

describe('updateErrors', () => {
  test('adds a new error to state', () => {
    const state: Battle = {
      ...defaultState,
      errors: ['one', 'two', 'three'],
    };

    const result = updateErrors(state, 'four');
    const expectedErrors = ['one', 'two', 'three', 'four'];
    expect(result).toEqual({ ...state, errors: expectedErrors });
  });

  test('returns the existing state if an error if it exists', () => {
    const errors = ['one', 'two', 'three'];
    const state: Battle = {
      ...defaultState,
      errors,
    };

    const result = updateErrors(state, 'three');
    expect(result).toEqual(state);
  });
});
