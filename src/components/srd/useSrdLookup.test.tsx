import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import SrdContext from './SrdContext';
import useSrdLookup from './useSrdLookup';

/** Lookups that settle when the test says so, by key. */
function lookups() {
  type Settle = { resolve: (value: string) => void; reject: (reason: Error) => void };
  const pending = new Map<string, Settle>();
  const lookUp = vi.fn(
    (key: string) =>
      new Promise<string>((resolve, reject) => {
        pending.set(key, { resolve, reject });
      }),
  );
  return {
    lookUp,
    answer: (key: string, value: string) => act(async () => pending.get(key)!.resolve(value)),
    fail: (key: string) => act(async () => pending.get(key)!.reject(new Error('offline'))),
  };
}

const reading = ({ children }: { children: ReactNode }) => (
  <SrdContext value>{children}</SrdContext>
);

describe('useSrdLookup', () => {
  it('loads, then gives what was found', async () => {
    const { lookUp, answer } = lookups();
    const { result } = renderHook(() => useSrdLookup('fireball', lookUp), { wrapper: reading });
    expect(result.current).toEqual({ status: 'loading', value: null });
    await answer('fireball', '8d6');
    expect(result.current).toEqual({ status: 'ready', value: '8d6' });
    expect(lookUp).toHaveBeenCalledTimes(1);
  });

  it('says when the lookup failed', async () => {
    const { lookUp, fail } = lookups();
    const { result } = renderHook(() => useSrdLookup('fireball', lookUp), { wrapper: reading });
    await fail('fireball');
    expect(result.current).toEqual({ status: 'unavailable', value: null });
  });

  it("never gives one key another key's answer", async () => {
    const { lookUp, answer } = lookups();
    const { result, rerender } = renderHook(({ key }) => useSrdLookup(key, lookUp), {
      wrapper: reading,
      initialProps: { key: 'fireball' },
    });
    await answer('fireball', '8d6');
    rerender({ key: 'shield' });
    expect(result.current.status).toBe('loading');

    rerender({ key: 'wish' });
    await answer('wish', 'anything');
    // An answer that comes late, to a key since replaced.
    await answer('shield', '+5 AC');
    expect(result.current).toEqual({ status: 'ready', value: 'anything' });
  });

  it('looks nothing up without a key, or on a device that reads no SRD', () => {
    const { lookUp } = lookups();
    const without = renderHook(() => useSrdLookup(null, lookUp), { wrapper: reading });
    const unread = renderHook(() => useSrdLookup('fireball', lookUp));
    expect(without.result.current.status).toBe('none');
    expect(unread.result.current.status).toBe('none');
    expect(lookUp).not.toHaveBeenCalled();
  });
});
