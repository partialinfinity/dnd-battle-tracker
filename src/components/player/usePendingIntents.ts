import { useCallback, useEffect, useState } from 'react';
import type { SharedBattle } from '../../sharing/protocol';

/** How long "Sending…" waits for a Shared Battle before it goes anyway. */
export const PENDING_FOR = 4000;

/**
 * What a Controller has sent and not yet seen applied. Nothing is applied on
 * the Player's device: the next Shared Battle carries the change, or it was
 * dropped. Either way the mark goes then, after a few seconds, or as soon as
 * the Dungeon Master is away (ADR 0004).
 */
export default function usePendingIntents(battle: SharedBattle | null, live: boolean) {
  const [pending, setPending] = useState<ReadonlyMap<number, readonly string[]>>(new Map());
  const [heardSince, setHeardSince] = useState({ battle, live });

  if (heardSince.battle !== battle || heardSince.live !== live) {
    setHeardSince({ battle, live });
    if (pending.size > 0) setPending(new Map());
  }

  useEffect(() => {
    if (pending.size === 0) return undefined;
    const timer = window.setTimeout(() => setPending(new Map()), PENDING_FOR);
    return () => window.clearTimeout(timer);
  }, [pending]);

  const markPending = useCallback(
    (creatureId: number, what: string) =>
      setPending((previous) => {
        const sending = previous.get(creatureId) ?? [];
        if (sending.includes(what)) return previous;
        return new Map(previous).set(creatureId, [...sending, what]);
      }),
    [],
  );

  return [pending, markPending] as const;
}
