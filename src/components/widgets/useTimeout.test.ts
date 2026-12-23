import { renderHook } from '@testing-library/react';
import useTimeout from './useTimeout';

type Props = { onElapsed: () => void; delay: number | null; restartOn?: unknown };

const render = (initialProps: Props) =>
  renderHook(({ onElapsed, delay, restartOn }: Props) => useTimeout(onElapsed, delay, restartOn), {
    initialProps,
  });

describe('useTimeout', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('calls the latest callback once, however often it renders', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render({ onElapsed: first, delay: 100 });
    vi.advanceTimersByTime(60);
    rerender({ onElapsed: second, delay: 100 });
    vi.advanceTimersByTime(40);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(500);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('starts again when restartOn changes', () => {
    const onElapsed = vi.fn();
    const { rerender } = render({ onElapsed, delay: 100, restartOn: 'one' });
    vi.advanceTimersByTime(60);
    rerender({ onElapsed, delay: 100, restartOn: 'two' });
    vi.advanceTimersByTime(60);
    expect(onElapsed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(40);
    expect(onElapsed).toHaveBeenCalledTimes(1);
  });

  it('stops at a null delay, and when unmounted', () => {
    const onElapsed = vi.fn();
    const { rerender, unmount } = render({ onElapsed, delay: 100 });
    rerender({ onElapsed, delay: null });
    vi.advanceTimersByTime(200);
    rerender({ onElapsed, delay: 100 });
    unmount();
    vi.advanceTimersByTime(200);
    expect(onElapsed).not.toHaveBeenCalled();
  });
});
