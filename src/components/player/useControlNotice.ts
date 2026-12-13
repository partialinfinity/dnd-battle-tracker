import { useEffect, useState } from 'react';
import type { ControllerView } from '../../sharing/protocol';

const NOTICE_MS = 6000;

/** The Creatures a Player Controls, by id, with their names. */
type Holdings = Map<number, string>;

const holdingsIn = (view: ControllerView | null): Holdings =>
  new Map((view?.creatures ?? []).map(({ id, name }) => [id, name]));

function noticeFor(before: Holdings, after: Holdings): string {
  const gained = [...after].filter(([id]) => !before.has(id)).map(([, name]) => name);
  const lost = [...before].filter(([id]) => !after.has(id)).map(([, name]) => name);
  return [
    gained.length > 0 && `The Dungeon Master gave you Control of ${gained.join(', ')}`,
    lost.length > 0 && `The Dungeon Master took back Control of ${lost.join(', ')}`,
  ]
    .filter(Boolean)
    .join('. ');
}

/**
 * A short notice when the Dungeon Master grants or revokes Control. While what
 * the Player holds isn't known (no battle yet, or a part still awaited just
 * after a reload), what then arrives isn't news.
 */
export default function useControlNotice(view: ControllerView | null, holdingsUnknown: boolean) {
  const [notice, setNotice] = useState('');
  // What the Player is known to hold: null while it isn't known yet.
  const [held, setHeld] = useState<Holdings | null>(() =>
    holdingsUnknown ? null : holdingsIn(view),
  );

  const known = holdingsUnknown ? null : holdingsIn(view);
  const idsOf = (map: Holdings | null) => (map ? [...map.keys()].join(',') : null);
  if (idsOf(known) !== idsOf(held)) {
    setHeld(known);
    if (held && known) setNotice(noticeFor(held, known));
  }

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return notice;
}
