import { useState, useEffect, useEffectEvent, useRef } from 'react';
import isHotkey from 'is-hotkey';
import BattleToolbar from '../page/BattleToolbar';
import Creatures from '../page/Creatures';
import Footer from '../page/footer/Footer';
import Title from '../page/Title';
import RulesSearchBar from '../page/RulesSearchBar';
import getSecondsElapsed from '../../state/TimeManager';
import { hotkeys } from '../../hotkeys/hotkeys';
import Loading from './Loading';
import type { CreaturesHandle } from '../page/Creatures';
import type { PlayerStatus } from '../../sharing/playerClient';
import type { SharedBattle } from '../../sharing/protocol';

export const WAITING_MESSAGE =
  "Waiting for the Dungeon Master… If they've stopped sharing, ask them for a new link";
export const STOPPED_MESSAGE = 'This battle is no longer shared';
export const UNREACHABLE_MESSAGE =
  "Can't reach this battle. Check the link with your Dungeon Master";

const noBattle: Omit<SharedBattle, 'battleId'> = {
  round: 0,
  creatures: [],
  activeCreatureId: null,
};

type RetryHandler = (() => void) | null;

function SessionStatus({ status, onRetry }: { status: PlayerStatus; onRetry: RetryHandler }) {
  if (status === 'waiting') return <p role="status">{WAITING_MESSAGE}</p>;
  if (status === 'stopped') return <p role="status">{STOPPED_MESSAGE}</p>;
  if (status === 'unreachable') {
    return (
      <div role="alert" className="player-session--unreachable">
        <p>{UNREACHABLE_MESSAGE}</p>
        {onRetry && (
          <button type="button" onClick={onRetry}>
            Retry
          </button>
        )}
      </div>
    );
  }
  return null;
}

// The Player Session's display. It only shows the Shared Battle it is given:
// the Dungeon Master's device already left out hidden Creatures and worked
// out whose turn Players see.
function PlayerApp({
  battleId,
  status,
  battle,
  onRetry,
}: {
  battleId: string | null;
  status: PlayerStatus;
  battle: SharedBattle | null;
  onRetry: RetryHandler;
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
  const activeCreature = creatures.find(({ id }) => id === activeCreatureId);
  const secondsElapsed = getSecondsElapsed(round);

  const onScrollActiveInitiative = () => {
    creaturesRef?.current?.scrollToCreature(activeCreatureId);
  };

  if (!battle && status === 'connecting') {
    return <Loading />;
  }

  return (
    <>
      <BattleToolbar
        initiative={activeCreature?.name ?? ''}
        round={round}
        secondsElapsed={secondsElapsed}
        creatureCount={creatures.length}
        rulesSearchOpen={rulesSearchOpened}
        toggleRulesSearch={toggleRulesSearch}
        playerSession
        onScrollActiveInitiative={onScrollActiveInitiative}
      />
      <div className="main-footer-wrapper">
        <RulesSearchBar rulesSearchOpened={rulesSearchOpened} onSearch={toggleRulesSearch} />
        <main className="main">
          <Title battleId={battleId ?? undefined} playerSession />
          <SessionStatus status={status} onRetry={onRetry} />
          <Creatures
            ref={creaturesRef}
            creatures={creatures}
            activeCreatureId={activeCreatureId}
            round={round}
            secondsElapsed={secondsElapsed}
            playerSession
          />
        </main>
        <Footer playerSession />
      </div>
    </>
  );
}

export default PlayerApp;
