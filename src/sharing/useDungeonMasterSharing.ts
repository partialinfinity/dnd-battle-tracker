// Sharing for the Dungeon Master app. The connection code is a lazy chunk,
// loaded only once a Battle is shared; the app works in full without it.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { deriveBattleId, generateSecret } from './battleId';
import type { DungeonMasterSession, DungeonMasterStatus } from './dungeonMasterClient';
import type { Battle as ProjectableBattle } from './projection';
import { startSharing, suspendSharing, resumeSharing, stopSharing } from '../state/BattleManager';
import { addError } from '../state/ErrorManager';

type SharingState = 'notShared' | 'sharing' | 'suspended';

type Battle = ProjectableBattle & {
  battleSecret?: string;
  sharing: SharingState;
  errors: string[];
};

type SetBattle = (update: (battle: Battle) => Battle) => void;

/** What the Dungeon Master is told about sharing, or null when all is well. */
export type SharingNotice = DungeonMasterStatus | 'unavailable' | null;

export const CHUNK_ERROR =
  'Sharing could not be loaded. Check your internet connection and try again.';

const loadClient = () => import('./dungeonMasterClient');

function relayAddress() {
  const { host, protocol } = window.location;
  return { host, protocol: protocol === 'https:' ? 'wss' : 'ws' } as const;
}

function withError(battle: Battle, error: string): Battle {
  return { ...battle, errors: addError(battle, error) };
}

export default function useDungeonMasterSharing(battle: Battle, setBattle: SetBattle) {
  const [status, setStatus] = useState<SharingNotice>(null);
  const session = useRef<DungeonMasterSession | null>(null);
  const latest = useRef(battle);
  const { battleId, battleSecret, sharing } = battle;

  useEffect(() => {
    latest.current = battle;
    session.current?.publish(battle);
  }, [battle]);

  // Connected while, and only while, the Battle is being shared.
  useEffect(() => {
    if (!__SHARING__ || sharing !== 'sharing' || !battleId || !battleSecret) return undefined;

    let cancelled = false;
    let current: DungeonMasterSession | null = null;

    loadClient().then(
      ({ connectDungeonMaster }) => {
        if (cancelled) return;
        current = connectDungeonMaster({
          ...relayAddress(),
          battleId,
          secret: battleSecret,
          onStatus: (next) => {
            setStatus(next);
            // A newer tab took over: never resume on its own.
            if (next === 'moved') setBattle(suspendSharing);
          },
        });
        session.current = current;
        current.publish(latest.current);
      },
      () => {
        if (cancelled) return;
        setStatus('unavailable');
        setBattle((prev) => withError(suspendSharing(prev), CHUNK_ERROR));
      },
    );

    return () => {
      cancelled = true;
      if (session.current === current) session.current = null;
      current?.suspend();
    };
  }, [sharing, battleId, battleSecret, setBattle]);

  const ensureClientLoads = useCallback(async () => {
    try {
      await loadClient();
      return true;
    } catch {
      setStatus('unavailable');
      setBattle((prev) => withError(prev, CHUNK_ERROR));
      return false;
    }
  }, [setBattle]);

  const start = useCallback(async () => {
    if (!(await ensureClientLoads())) return;
    const secret = generateSecret();
    const identity = { battleId: await deriveBattleId(secret), battleSecret: secret };
    setStatus(null);
    setBattle((prev) => startSharing(prev, identity));
  }, [ensureClientLoads, setBattle]);

  const resume = useCallback(async () => {
    if (!(await ensureClientLoads())) return;
    setStatus(null);
    setBattle(resumeSharing);
  }, [ensureClientLoads, setBattle]);

  const suspend = useCallback(() => {
    setStatus(null);
    setBattle(suspendSharing);
  }, [setBattle]);

  // Tell Players first, connecting just for that if Suspended, then forget the
  // Battle ID and secret. If the relay can't be told, the ID is abandoned anyway.
  const stop = useCallback(async () => {
    const { battleId: id, battleSecret: secret } = latest.current;
    try {
      const active = session.current;
      session.current = null;
      if (active) await active.stop();
      else if (id && secret) {
        const { connectDungeonMaster } = await loadClient();
        await connectDungeonMaster({
          ...relayAddress(),
          battleId: id,
          secret,
          onStatus: () => {},
        }).stop();
      }
    } catch {
      // Nothing more to do: the Battle ID is forgotten below.
    }
    setStatus(null);
    setBattle(stopSharing);
  }, [setBattle]);

  return useMemo(
    () => ({ status, start, suspend, resume, stop }),
    [status, start, suspend, resume, stop],
  );
}
