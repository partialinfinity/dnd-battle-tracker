import { useEffect, useRef, useState } from 'react';
import PlayerApp from './PlayerApp';
import { connectPlayer } from '../../sharing/playerClient';
import type { PlayerSession, PlayerSessionState } from '../../sharing/playerClient';
import { relayAddress } from '../../sharing/relayAddress';

// A Player Session of one Shared Battle. A link that holds no Battle ID is a
// bad link: it says so straight away, with nothing to retry.
export default function PlayerAppWrapper({ battleId }: { battleId: string | null }) {
  const [session, setSession] = useState<PlayerSessionState>({
    status: 'connecting',
    battle: null,
  });
  const connection = useRef<PlayerSession | null>(null);

  useEffect(() => {
    if (!battleId) return undefined;
    const current = connectPlayer({ ...relayAddress(), battleId, onChange: setSession });
    connection.current = current;
    return () => current.close();
  }, [battleId]);

  return (
    <PlayerApp
      battleId={battleId}
      status={battleId ? session.status : 'badlink'}
      battle={session.battle}
      onRetry={battleId ? () => connection.current?.retry() : null}
    />
  );
}
