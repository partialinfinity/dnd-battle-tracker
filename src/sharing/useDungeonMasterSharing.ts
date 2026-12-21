// Sharing for the Dungeon Master app. The connection code is a lazy chunk,
// loaded only once a Battle is shared; the app works in full without it.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { deriveBattleId } from './battleId';
import { generateSecret } from './secret';
import { deriveBattleKeyText } from './battleKey';
import type { BattleKeyText } from './battleKey';
import type { DungeonMasterConnection, DungeonMasterStatus } from './dungeonMasterClient';
import { startSharing, suspendSharing, resumeSharing, stopSharing } from '../state/BattleManager';
import { addError } from '../state/ErrorManager';
import { relayAddress } from './relayAddress';
import { rosterView } from './roster';
import type { Roster } from './roster';
import { heardPlayers } from './heardPlayers';
import type { PlayerId } from './playerIdentity';
import {
  dismissRelease as dismissReleaseIn,
  giveBackControl,
  grantControl,
  rememberHello,
  revokeControl,
} from '../state/ControlManager';
import { receiveControllerIntent } from '../state/ControllerIntents';
import type { OpenedHello } from './playerMessages';
import type { Battle } from '../domain/types';

export type { SharingState } from '../domain/types';

type SetBattle = (update: (battle: Battle) => Battle) => void;

/** What the Dungeon Master is told about sharing, or null when all is well. */
export type SharingNotice = DungeonMasterStatus | 'unavailable' | null;

export const CHUNK_ERROR =
  'Sharing could not be loaded. Check your internet connection and try again.';

const loadClient = () => import('./dungeonMasterClient');

function withError(battle: Battle, error: string): Battle {
  return { ...battle, errors: addError(battle, error) };
}

export default function useDungeonMasterSharing(battle: Battle, setBattle: SetBattle) {
  const [notice, setNotice] = useState<SharingNotice>(null);
  // Everyone heard from since this page loaded: in memory only (ADR 0004).
  const [roster, setRoster] = useState<Roster>([]);
  const session = useRef<DungeonMasterConnection | null>(null);
  const latest = useRef(battle);
  // The roster and each Player's highest counter, to start a Controller's mark.
  const heard = useRef(heardPlayers());
  const { battleId, battleSecret, sharing } = battle;
  const [derivedKey, setDerivedKey] = useState<{ secret: string; key: BattleKeyText } | null>(null);
  // The share link's Battle Key, for this secret only: null until derived.
  const battleKey = derivedKey && derivedKey.secret === battleSecret ? derivedKey.key : null;

  useEffect(() => {
    if (!__SHARING__ || !battleSecret) return undefined;
    let cancelled = false;
    deriveBattleKeyText(battleSecret).then((key) => {
      if (!cancelled) setDerivedKey({ secret: battleSecret, key });
    });
    return () => {
      cancelled = true;
    };
  }, [battleSecret]);

  useEffect(() => {
    latest.current = battle;
    session.current?.publish(battle);
  }, [battle]);

  // Connected while, and only while, the Battle is being shared.
  useEffect(() => {
    if (!__SHARING__ || sharing !== 'sharing' || !battleId || !battleSecret) return undefined;

    let cancelled = false;
    let current: DungeonMasterConnection | null = null;

    loadClient().then(
      ({ connectDungeonMaster }) => {
        if (cancelled) return;
        current = connectDungeonMaster({
          ...relayAddress(),
          battleId,
          secret: battleSecret,
          onStatus: (next) => {
            setNotice(next);
            // A newer tab took over: never resume on its own.
            if (next === 'moved') setBattle(suspendSharing);
          },
          onHello: (frame: OpenedHello) => {
            const isController = (playerId: string) =>
              Object.hasOwn(latest.current.controllers ?? {}, playerId);
            // A Player the roster drops Controls nothing: their key goes too.
            for (const playerId of heard.current.hello(frame, isController)) {
              current?.forget(playerId);
            }
            setRoster(heard.current.roster());
            setBattle((prev) => rememberHello(prev, frame));
          },
          // Applied one at a time, as they arrive (ADR 0004).
          onIntent: (playerId: PlayerId, opened) => {
            setBattle((prev) => {
              const next = receiveControllerIntent(prev, playerId, opened);
              // Only an intent the Battle took raises the counter it remembers.
              // Raising it is max-only, so a second run of this update is harmless.
              if (next.controllers?.[playerId]?.highWaterMark === opened.counter) {
                heard.current.intent(playerId, opened.counter);
              }
              return next;
            });
          },
        });
        session.current = current;
        current.publish(latest.current);
      },
      () => {
        if (cancelled) return;
        setNotice('unavailable');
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
      setNotice('unavailable');
      setBattle((prev) => withError(prev, CHUNK_ERROR));
      return false;
    }
  }, [setBattle]);

  const start = useCallback(async () => {
    if (!(await ensureClientLoads())) return false;
    const secret = generateSecret();
    const identity = { battleId: await deriveBattleId(secret), battleSecret: secret };
    setNotice(null);
    // A new Battle ID means new Player identities, even after a file load
    // that dropped the old one without Stop Sharing.
    heard.current.clear();
    setRoster([]);
    setBattle((prev) => startSharing(prev, identity));
    return true;
  }, [ensureClientLoads, setBattle]);

  const resume = useCallback(async () => {
    if (!(await ensureClientLoads())) return;
    setNotice(null);
    setBattle(resumeSharing);
  }, [ensureClientLoads, setBattle]);

  const suspend = useCallback(() => {
    setNotice(null);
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
    setNotice(null);
    // A new Battle ID means new Player identities.
    heard.current.clear();
    setRoster([]);
    setBattle(stopSharing);
  }, [setBattle]);

  const { controllers } = battle;
  const players = useMemo(() => rosterView(roster, controllers), [roster, controllers]);

  const grant = useCallback(
    (creatureId: number, playerId: string) => {
      const player = players.find((entry) => entry.playerId === playerId);
      if (!player) return;
      const { displayName } = player;
      setBattle((prev) =>
        grantControl(prev, creatureId, {
          playerId,
          displayName,
          // The highest counter known, from a hello or an intent since.
          highWaterMark: heard.current.counter(playerId),
        }),
      );
    },
    [players, setBattle],
  );

  const revoke = useCallback(
    (creatureId: number) => setBattle((prev) => revokeControl(prev, creatureId)),
    [setBattle],
  );

  // Back to the Player who released it, past anything heard from them since.
  const giveBack = useCallback(
    (creatureId: number) =>
      setBattle((prev) => {
        const playerId = prev.releases?.[creatureId]?.playerId;
        const counter = playerId ? heard.current.counter(playerId) : 0;
        return giveBackControl(prev, creatureId, counter);
      }),
    [setBattle],
  );

  const dismissRelease = useCallback(
    (creatureId: number) => setBattle((prev) => dismissReleaseIn(prev, creatureId)),
    [setBattle],
  );

  return useMemo(
    () => ({
      notice,
      battleKey,
      players,
      grant,
      revoke,
      giveBack,
      dismissRelease,
      start,
      suspend,
      resume,
      stop,
    }),
    [
      notice,
      battleKey,
      players,
      grant,
      revoke,
      giveBack,
      dismissRelease,
      start,
      suspend,
      resume,
      stop,
    ],
  );
}
