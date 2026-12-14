import { useCallback, useEffect, useState } from 'react';
import type { ControllerView } from '../../sharing/protocol';

const NOTICE_MS = 6000;

/** The Creatures a Player Controls, by id, with their names. */
type Holdings = Map<number, string>;

const holdingsIn = (view: ControllerView | null): Holdings =>
  new Map((view?.creatures ?? []).map(({ id, name }) => [id, name]));

function noticeFor(before: Holdings, after: Holdings, released: ReadonlySet<number>): string {
  const gained = [...after].filter(([id]) => !before.has(id)).map(([, name]) => name);
  const lostIds = [...before].filter(([id]) => !after.has(id));
  const given = lostIds.filter(([id]) => released.has(id)).map(([, name]) => name);
  const taken = lostIds.filter(([id]) => !released.has(id)).map(([, name]) => name);
  return [
    gained.length > 0 && `The Dungeon Master gave you Control of ${gained.join(', ')}`,
    given.length > 0 && `You released Control of ${given.join(', ')}`,
    taken.length > 0 && `The Dungeon Master took back Control of ${taken.join(', ')}`,
  ]
    .filter(Boolean)
    .join('. ');
}

/**
 * A short notice when the Dungeon Master grants or revokes Control, or the
 * Player's own release has gone through (markReleased, as it is sent). While what
 * the Player holds isn't known (no battle yet, or a part still awaited just
 * after a reload), what then arrives isn't news.
 */
export default function useControlNotice(view: ControllerView | null, holdingsUnknown: boolean) {
  const [notice, setNotice] = useState('');
  // What the Player released and hasn't yet seen go.
  const [released, setReleased] = useState<ReadonlySet<number>>(new Set());
  const markReleased = useCallback(
    (creatureId: number) => setReleased((previous) => new Set(previous).add(creatureId)),
    [],
  );
  // What the Player is known to hold: null while it isn't known yet.
  const [held, setHeld] = useState<Holdings | null>(() =>
    holdingsUnknown ? null : holdingsIn(view),
  );

  const known = holdingsUnknown ? null : holdingsIn(view);
  const idsOf = (map: Holdings | null) => (map ? [...map.keys()].join(',') : null);
  if (idsOf(known) !== idsOf(held)) {
    setHeld(known);
    if (held && known) {
      setNotice(noticeFor(held, known, released));
      const gone = [...released].filter((id) => !known.has(id));
      if (gone.length > 0) setReleased(new Set([...released].filter((id) => known.has(id))));
    }
  }

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return [notice, markReleased] as const;
}
