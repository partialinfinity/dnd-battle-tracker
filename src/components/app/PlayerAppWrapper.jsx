import { useEffect, useRef, useState } from 'react';
import PlayerApp from './PlayerApp';
import { connectPlayer } from '../../sharing/playerClient';

function relayAddress() {
  const { host, protocol } = window.location;
  return { host, protocol: protocol === 'https:' ? 'wss' : 'ws' };
}

// A Player Session of one Shared Battle. A link that holds no Battle ID can't
// reach a battle, so it says so straight away.
export default function PlayerAppWrapper({ battleId }) {
  const [session, setSession] = useState({
    status: battleId ? 'connecting' : 'unreachable',
    battle: null,
  });
  const connection = useRef(null);

  useEffect(() => {
    if (!battleId) return undefined;
    connection.current = connectPlayer({ ...relayAddress(), battleId, onChange: setSession });
    return () => connection.current?.close();
  }, [battleId]);

  return (
    <PlayerApp
      battleId={battleId}
      status={session.status}
      battle={session.battle}
      onRetry={() => connection.current?.retry()}
    />
  );
}
