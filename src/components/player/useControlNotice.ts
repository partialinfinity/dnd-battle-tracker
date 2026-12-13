import { useEffect, useState } from 'react';
import type { ControllerView } from '../../sharing/protocol';

const NOTICE_MS = 6000;

type Held = Map<number, string>;

const heldIn = (view: ControllerView | null): Held =>
  new Map((view?.creatures ?? []).map(({ id, name }) => [id, name]));

function noticeFor(before: Held, after: Held): string {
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
export default function useControlNotice(view: ControllerView | null, unknown: boolean) {
  const [notice, setNotice] = useState('');
  // What the Player is known to hold: null while it isn't known yet.
  const [held, setHeld] = useState<Held | null>(() => (unknown ? null : heldIn(view)));

  const known = unknown ? null : heldIn(view);
  const key = (map: Held | null) => (map ? [...map.keys()].join(',') : null);
  if (key(known) !== key(held)) {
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
