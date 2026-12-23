import { StrictMode } from 'react';
import { fireEvent, renderHook } from '@testing-library/react';
import useWindowEvent from './useWindowEvent';

describe('useWindowEvent', () => {
  it('calls the latest handler, without subscribing again', () => {
    const subscribe = vi.spyOn(window, 'addEventListener');
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ handler }) => useWindowEvent('keydown', handler), {
      initialProps: { handler: first },
    });
    rerender({ handler: second });
    fireEvent.keyDown(window, { key: 'a' });

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(subscribe.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(1);
    subscribe.mockRestore();
  });

  it('listens only while enabled', () => {
    const handler = vi.fn();
    const { rerender } = renderHook(({ on }) => useWindowEvent('keydown', handler, on), {
      initialProps: { on: false },
    });
    fireEvent.keyDown(window, { key: 'a' });
    expect(handler).not.toHaveBeenCalled();

    rerender({ on: true });
    fireEvent.keyDown(window, { key: 'a' });
    expect(handler).toHaveBeenCalledTimes(1);

    rerender({ on: false });
    fireEvent.keyDown(window, { key: 'a' });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('hears an event once under StrictMode, and not at all once unmounted', () => {
    const handler = vi.fn();
    const { unmount } = renderHook(() => useWindowEvent('keydown', handler), {
      wrapper: StrictMode,
    });
    fireEvent.keyDown(window, { key: 'a' });
    expect(handler).toHaveBeenCalledTimes(1);

    unmount();
    fireEvent.keyDown(window, { key: 'a' });
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
