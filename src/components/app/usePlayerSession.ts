import { useCallback, useEffect, useRef, useState } from 'react';
import { connectPlayer } from '../../sharing/playerClient';
import type { PlayerSession, PlayerSessionState } from '../../sharing/playerClient';
import { relayAddress } from '../../sharing/relayAddress';
import type { ShareLinkReading } from '../../sharing/shareLink';
import { loadPlayerIdentity, saveDisplayName, takeNextCounter } from '../../sharing/playerIdentity';
import type { PlayerIdentity } from '../../sharing/playerIdentity';
import type { ControllerIntent } from '../../sharing/protocol';

const CONNECTING: PlayerSessionState = {
  status: 'connecting',
  battle: null,
  view: null,
  viewAwaited: false,
  versionMismatch: null,
  droppedUpdate: false,
};

/**
 * A Player Session of the Shared Battle a link joins. It connects once the
 * Player has joined, with or without a name, and closes with the page. A link
 * that can't join one has no identity, and never connects.
 */
export default function usePlayerSession(link: ShareLinkReading) {
  const [session, setSession] = useState(CONNECTING);
  const connection = useRef<PlayerSession | null>(null);
  const join = link.kind === 'join' ? link : null;
  const battleId = join?.battleId ?? null;
  const battleKey = join?.battleKey ?? null;
  const [identity, setIdentity] = useState<PlayerIdentity | null>(() =>
    battleId ? loadPlayerIdentity(battleId) : null,
  );
  // The hello reads the identity as it is when it is sent.
  const latestIdentity = useRef(identity);
  useEffect(() => {
    latestIdentity.current = identity;
  }, [identity]);
  const joined = identity?.displayName != null;

  useEffect(() => {
    if (!battleId || !battleKey || !joined) return undefined;
    const current = connectPlayer({
      ...relayAddress(),
      battleId,
      battleKey,
      hello: () => {
        const { playerKey, counter, displayName } = latestIdentity.current!;
        return { playerKey, counter, displayName: displayName ?? '' };
      },
      takeNextCounter: () => {
        const counter = takeNextCounter(battleId);
        latestIdentity.current = { ...latestIdentity.current!, counter };
        return counter;
      },
      onChange: setSession,
    });
    connection.current = current;
    return () => current.close();
  }, [battleId, battleKey, joined]);

  /** Sends a Controller's edit: false when it couldn't go. */
  const sendIntent = useCallback(
    (intent: ControllerIntent) => connection.current?.sendIntent(intent) ?? false,
    [],
  );

  /** Joins under a name, or changes it. */
  const chooseDisplayName = (displayName: string) => {
    if (!battleId) return;
    const next = saveDisplayName(battleId, displayName.trim());
    latestIdentity.current = next;
    setIdentity(next);
    if (joined) connection.current?.sayHello();
  };

  const retry = () => connection.current?.retry();

  return { session, identity, sendIntent, chooseDisplayName, retry };
}
