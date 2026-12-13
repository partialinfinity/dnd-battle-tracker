import { useEffect, useRef, useState } from 'react';
import PlayerApp from './PlayerApp';
import { connectPlayer } from '../../sharing/playerClient';
import type { PlayerSession, PlayerSessionState } from '../../sharing/playerClient';
import { relayAddress } from '../../sharing/relayAddress';
import { shareLink } from '../../sharing/shareLink';
import type { ShareLinkReading } from '../../sharing/shareLink';

// A Player Session of one Shared Battle. A link that can't join one shows its
// problem straight away, with nothing to retry.
export default function PlayerAppWrapper({ link }: { link: ShareLinkReading }) {
  const [session, setSession] = useState<PlayerSessionState>({
    status: 'connecting',
    battle: null,
  });
  const connection = useRef<PlayerSession | null>(null);
  const join = link.kind === 'join' ? link : null;
  const battleId = join?.battleId ?? null;
  const battleKey = join?.battleKey ?? null;

  useEffect(() => {
    if (!battleId || !battleKey) return undefined;
    const current = connectPlayer({ ...relayAddress(), battleId, battleKey, onChange: setSession });
    connection.current = current;
    return () => current.close();
  }, [battleId, battleKey]);

  return (
    <PlayerApp
      battleId={battleId}
      link={join && shareLink(window.location.href, join.battleId, join.battleKey).href}
      status={link.kind === 'join' ? session.status : link.kind}
      battle={session.battle}
      onRetry={join ? () => connection.current?.retry() : null}
    />
  );
}
