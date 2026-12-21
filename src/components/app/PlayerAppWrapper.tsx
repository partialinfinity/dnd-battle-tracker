import { useCallback, useEffect, useRef, useState } from 'react';
import PlayerApp from './PlayerApp';
import { connectPlayer } from '../../sharing/playerClient';
import type { PlayerSession, PlayerSessionState } from '../../sharing/playerClient';
import { relayAddress } from '../../sharing/relayAddress';
import { shareLink } from '../../sharing/shareLink';
import type { ShareLinkReading } from '../../sharing/shareLink';
import { loadPlayerIdentity, saveDisplayName, takeNextCounter } from '../../sharing/playerIdentity';
import type { PlayerIdentity } from '../../sharing/playerIdentity';
import type { ControllerIntent } from '../../sharing/protocol';

// A Player Session of one Shared Battle. A link that can't join one shows its
// problem straight away, with nothing to retry. The Player joins once, with
// or without a name, before the session connects.
export default function PlayerAppWrapper({ link }: { link: ShareLinkReading }) {
  const [session, setSession] = useState<PlayerSessionState>({
    status: 'connecting',
    battle: null,
    view: null,
    viewAwaited: false,
    versionMismatch: null,
    droppedUpdate: false,
  });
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

  const sendIntent = useCallback(
    (intent: ControllerIntent) => connection.current?.sendIntent(intent) ?? false,
    [],
  );

  const chooseDisplayName = (displayName: string) => {
    if (!battleId) return;
    const next = saveDisplayName(battleId, displayName.trim());
    latestIdentity.current = next;
    setIdentity(next);
    if (joined) connection.current?.sayHello();
  };

  return (
    <PlayerApp
      battleId={battleId}
      link={join && shareLink(window.location.href, join.battleId, join.battleKey).href}
      status={link.kind === 'join' ? session.status : link.kind}
      battle={session.battle}
      view={session.view}
      viewAwaited={session.viewAwaited}
      versionMismatch={session.versionMismatch}
      droppedUpdate={session.droppedUpdate}
      onIntent={sendIntent}
      onRetry={join ? () => connection.current?.retry() : null}
      player={identity && { displayName: identity.displayName, onChooseName: chooseDisplayName }}
    />
  );
}
