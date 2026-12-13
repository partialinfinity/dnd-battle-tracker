import { useState, useEffect, useEffectEvent, useRef } from 'react';
import isHotkey from 'is-hotkey';
import Creatures from '../page/Creatures';
import Footer from '../page/footer/Footer';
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
import type { SharedBattle } from '../../sharing/protocol';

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
}: {
  battleId: string | null;
  /** The Shared Battle's whole link, for Players to pass on. */
  link?: string | null;
  status: PlayerViewStatus;
  battle: SharedBattle | null;
  onRetry: (() => void) | null;
  /** Who the Player is to the Dungeon Master: null until they have joined. */
  player?: { displayName: string | null; onChooseName: (displayName: string) => void } | null;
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

  const { round, creatures, activeCreatureId } = battle ?? noBattle;
  const secondsElapsed = getSecondsElapsed(round);
  const { showsBattle, stale } = sessionStatus(status);
  const battleShown = showsBattle && !!battle;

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
        <RulesSearchBar rulesSearchOpened={rulesSearchOpened} onSearch={toggleRulesSearch} />
        <main className={`main player-main ${stale ? 'player-main__stale' : ''}`}>
          {status === 'connecting' && !battle && <PlayerSkeleton />}
          {!battleShown && status !== 'connecting' && (
            <p className="player-empty">No battle to show yet.</p>
          )}
          {battleShown && (
            <Creatures
              ref={creaturesRef}
              creatures={creatures}
              activeCreatureId={activeCreatureId}
              round={round}
              secondsElapsed={secondsElapsed}
              playerSession
            />
          )}
        </main>
        <Footer playerSession />
      </div>
    </>
  );
}
export default PlayerApp;
