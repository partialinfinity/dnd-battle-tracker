import { useState, useCallback, useEffect, useEffectEvent, useMemo, useRef } from 'react';
import isHotkey from 'is-hotkey';
import Creatures from '../page/Creatures';
import Footer from '../page/footer/Footer';
import SrdContext from './SrdContext';
import RulesSearchBar from '../page/RulesSearchBar';
import getSecondsElapsed from '../../state/TimeManager';
import { hotkeys } from '../../hotkeys/hotkeys';
import type { CreaturesHandle } from '../page/Creatures';
import PlayerToolbar from '../player/PlayerToolbar';
import NowLine from '../player/NowLine';
import PlayerNotice from '../player/PlayerNotice';
import PlayerSkeleton from '../player/PlayerSkeleton';
import JoinDialog from '../player/JoinDialog';
import NamePill from '../player/NamePill';
import { sessionStatus, type PlayerViewStatus } from '../../display/playerSession';
import { withControllerView } from '../../display/controlledBattle';
import useControlNotice from '../player/useControlNotice';
import type { ControllerIntent, ControllerView, SharedBattle } from '../../sharing/protocol';
import usePendingIntents from '../player/usePendingIntents';
import { SENDING } from '../player/controllerMode';
import type { VersionMismatch } from '../../sharing/playerClient';

/** What a Player is told while their build and the Dungeon Master's send different messages. */
const VERSION_NOTICE: Record<VersionMismatch, string> = {
  playerBehind: 'Reload to keep up',
  dungeonMasterBehind: 'The Dungeon Master needs to reload',
};

const noBattle: Omit<SharedBattle, 'battleId'> = {
  round: 0,
  creatures: [],
  activeCreatureId: null,
};

// The Player Session's display. It only shows the Shared Battle it is given:
// the Dungeon Master's device already left out hidden Creatures, put each
// Alias in place of its name, and worked out whose turn Players see. It mirrors the Dungeon
// Master's screen with every control taken out, and adds the Now line.
function PlayerApp({
  battleId,
  link = null,
  status,
  battle,
  onRetry,
  player = null,
  view = null,
  viewAwaited = false,
  versionMismatch = null,
  droppedUpdate = false,
  onIntent,
}: {
  battleId: string | null;
  /** The Shared Battle's whole link, for Players to pass on. */
  link?: string | null;
  status: PlayerViewStatus;
  battle: SharedBattle | null;
  onRetry: (() => void) | null;
  /** Who the Player is to the Dungeon Master: null until they have joined. */
  player?: { displayName: string | null; onChooseName: (displayName: string) => void } | null;
  /** The Player's part: the Creatures they Control, whole (ADR 0004). */
  view?: ControllerView | null;
  /** They hold Control, but their part hasn't opened yet. */
  viewAwaited?: boolean;
  /** Their build and the Dungeon Master's differ: they only watch, with no part. */
  versionMismatch?: VersionMismatch | null;
  /** The last update couldn't be read: the last good one is on screen. */
  droppedUpdate?: boolean;
  /** Sends a Controller's edit to the Dungeon Master: false when it couldn't go. */
  onIntent?: (intent: ControllerIntent) => boolean;
}) {
  const [rulesSearchOpened, setRulesSearchOpened] = useState(false);
  const creaturesRef = useRef<CreaturesHandle>(null);

  const toggleRulesSearch = () => {
    setRulesSearchOpened((prev) => !prev);
  };

  const hotKeyHandler = (e: KeyboardEvent) => {
    if (isHotkey(hotkeys.rulesSearchBar, e)) {
      e.preventDefault();
      toggleRulesSearch();
    }
  };

  const onHotKey = useEffectEvent((e: KeyboardEvent) => hotKeyHandler(e));

  useEffect(() => {
    const listener = (e: KeyboardEvent) => onHotKey(e);
    window.addEventListener('keydown', listener);

    return () => window.removeEventListener('keydown', listener);
  }, []);

  // A part from another version may not read as this one's, so it is left out:
  // the Player watches the Shared Battle, with no editing controls.
  const part = versionMismatch ? null : view;
  const { round, creatures, activeCreatureId, controlled, rechargePrompts } = withControllerView(
    battle ?? noBattle,
    part,
  );
  // Until a battle arrives, what the Player holds isn't known yet.
  const [controlNotice, markReleased] = useControlNotice(
    part,
    viewAwaited || battle === null || !!versionMismatch,
  );
  const secondsElapsed = getSecondsElapsed(round);
  const { showsBattle, stale } = sessionStatus(status);
  const battleShown = showsBattle && !!battle;

  // A Controller's own cards send intents, and say so until the next Shared
  // Battle; with the Dungeon Master away, they send nothing (ADR 0004).
  const live = status === 'live';
  const [pending, markPending] = usePendingIntents(battle, live);
  const send = useCallback(
    (intent: ControllerIntent) => {
      const sent = onIntent?.(intent) ?? false;
      if (sent) markPending(intent.creatureId, SENDING[intent.op]);
      if (sent && intent.op === 'releaseControl') markReleased(intent.creatureId);
      return sent;
    },
    [onIntent, markPending, markReleased],
  );
  const controllerMode = useMemo(() => ({ send, away: !live, pending }), [send, live, pending]);

  return (
    <>
      <PlayerToolbar
        battleId={battleId}
        link={link}
        status={status}
        round={round}
        secondsElapsed={secondsElapsed}
        showsBattle={battleShown}
        rulesSearchOpen={rulesSearchOpened}
        toggleRulesSearch={toggleRulesSearch}
        namePill={
          player?.displayName != null && (
            <NamePill displayName={player.displayName} onRename={player.onChooseName} />
          )
        }
      />
      {player && player.displayName === null && <JoinDialog onJoin={player.onChooseName} />}
      <div className="main-footer-wrapper player-session">
        <PlayerNotice status={status} onRetry={onRetry} />
        {battleShown && (
          <NowLine round={round} creatures={creatures} activeCreatureId={activeCreatureId} />
        )}
        {versionMismatch && (
          <p className="control-notice" role="status" aria-label="Version">
            {VERSION_NOTICE[versionMismatch]}
          </p>
        )}
        {battleShown && droppedUpdate && (
          <p className="control-notice" role="status" aria-label="Update">
            An update from the Dungeon Master couldn't be read
          </p>
        )}
        {battleShown && (
          <p className="control-notice" role="status" aria-label="Control">
            {controlNotice}
          </p>
        )}
        <RulesSearchBar rulesSearchOpened={rulesSearchOpened} onSearch={toggleRulesSearch} />
        <main className={`main player-main ${stale ? 'player-main__stale' : ''}`}>
          {status === 'connecting' && !battle && <PlayerSkeleton />}
          {!battleShown && status !== 'connecting' && (
            <p className="player-empty">No battle to show yet.</p>
          )}
          {battleShown && (
            // This device looks up SRD text itself (ADR 0006). Only a Controller's cards
            // carry spells, so only a Controller ever opens or searches them.
            <SrdContext.Provider value>
              <Creatures
                ref={creaturesRef}
                creatures={creatures}
                activeCreatureId={activeCreatureId}
                round={round}
                secondsElapsed={secondsElapsed}
                controlled={controlled}
                rechargePrompts={rechargePrompts}
                controllerMode={controllerMode}
                playerSession
              />
            </SrdContext.Provider>
          )}
        </main>
        <Footer playerSession />
      </div>
    </>
  );
}
export default PlayerApp;
