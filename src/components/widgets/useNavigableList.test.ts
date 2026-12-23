import { act, fireEvent, renderHook } from '@testing-library/react';
import useNavigableList from './useNavigableList';

const UP = { keyCode: 38 };
const DOWN = { keyCode: 40 };
const HOME = { keyCode: 36 };
const END = { keyCode: 35 };

function setUp(count: number) {
  const parentRef = { current: document.createElement('div') };
  const onNavigate = vi.fn();
  const { result } = renderHook(() => useNavigableList({ count, parentRef, onNavigate }));
  /** Presses a key: whether the browser may still act on it. */
  const press = (key: object) => {
    let allowed = true;
    act(() => {
      allowed = fireEvent.keyDown(parentRef.current, key);
    });
    return allowed;
  };
  return { current: () => result.current[0], onNavigate, press };
}

describe('useNavigableList', () => {
  it.each([
    ['Down starts at the first item', [DOWN], 0],
    ['Up starts at the last item', [UP], 2],
    ['Down wraps to the first item', [END, DOWN], 0],
    ['Up wraps to the last item', [HOME, UP], 2],
    ['Down and Up step by one', [DOWN, DOWN, DOWN, UP], 1],
  ])('%s', (_, keys, expected) => {
    const list = setUp(3);
    keys.forEach((key) => list.press(key));
    expect(list.current()).toBe(expected);
    expect(list.onNavigate).toHaveBeenCalledTimes(keys.length);
  });

  it('leaves a modified arrow key alone', () => {
    const list = setUp(3);
    expect(list.press({ ...DOWN, altKey: true })).toBe(true);
    expect(list.current()).toBeNull();
  });

  it('goes nowhere in an empty list, and leaves its keys to the browser', () => {
    const list = setUp(0);
    [DOWN, UP, HOME, END].forEach((key) => expect(list.press(key)).toBe(true));
    expect(list.current()).toBeNull();
    expect(list.onNavigate).not.toHaveBeenCalled();
  });
});
