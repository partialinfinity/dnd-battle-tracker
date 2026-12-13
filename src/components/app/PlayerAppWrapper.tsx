import { useEffect, useRef, useState } from 'react';
import PlayerApp from './PlayerApp';
import { connectPlayer } from '../../sharing/playerClient';
import type { PlayerSession, PlayerSessionState } from '../../sharing/playerClient';
import { relayAddress } from '../../sharing/relayAddress';
import type { ShareLinkReading } from '../../sharing/shareLink';
import type { PlayerViewStatus } from '../../display/playerSession';

// A link's problem, when it can't join a Player Session: it says so straight
// away, with nothing to retry.
const LINK_STATUS: Record<Exclude<ShareLinkReading['kind'], 'join'>, PlayerViewStatus> = {
  bad: 'badlink',
  outdated: 'outdated',
  unreadable: 'unreadable',
};

// A Player Session of one Shared Battle.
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
      status={link.kind === 'join' ? session.status : LINK_STATUS[link.kind]}
      battle={session.battle}
      onRetry={join ? () => connection.current?.retry() : null}
    />
  );
}
