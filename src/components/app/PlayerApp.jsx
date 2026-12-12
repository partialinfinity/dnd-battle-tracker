import { useState, useEffect, useEffectEvent, useRef } from 'react';
import isHotkey from 'is-hotkey';
import BattleToolbar from '../page/BattleToolbar';
import Creatures from '../page/Creatures';
import Footer from '../page/footer/Footer';
import Errors from '../error/Errors';
import Title from '../page/Title';
import RulesSearchBar from '../page/RulesSearchBar';
import { newBattleState } from '../../state/BattleManager';
import { getInitiative } from '../../state/InitiativeManager';
import getSecondsElapsed from '../../state/TimeManager';
import { getCreatureList } from '../../state/CreatureListManager';
import { hotkeys } from '../../hotkeys/hotkeys';
import Loading from './Loading';

// Unreachable while sharing is off: the Sharing spec reuses this display.
function getBattleData(getLoading, getData, syncLoading, syncData) {
  if (!syncLoading && syncData && syncData.onUpdateDndbattletracker) {
    return syncData.onUpdateDndbattletracker;
  }

  if (!getLoading && getData && getData.getDndbattletracker) {
    return getData.getDndbattletracker;
  }

  return newBattleState();
}

function PlayerApp({
  battleId,
  getLoading,
  syncLoading,
  getError,
  syncError,
  getData,
  syncData,
  onlineError,
}) {
  // The error the banner was dismissed for; a different one shows it again.
  const [dismissedError, setDismissedError] = useState(null);
  const [rulesSearchOpened, setRulesSearchOpened] = useState(false);

  const toggleRulesSearch = () => {
    setRulesSearchOpened((prev) => !prev);
  };

  const battleData = getBattleData(getLoading, getData, syncLoading, syncData);

  const creaturesRef = useRef();
  const error = onlineError || getError || syncError;
  const errors = Boolean(error) && error !== dismissedError;

  const hotKeyHandler = (e) => {
    if (isHotkey(hotkeys.rulesSearchBar, e)) {
      e.preventDefault();
      toggleRulesSearch();
    }
  };

  const onHotKey = useEffectEvent((e) => hotKeyHandler(e));

  useEffect(() => {
    const listener = (e) => onHotKey(e);
    window.addEventListener('keydown', listener);

    return () => window.removeEventListener('keydown', listener);
  }, []);

  const loading = !getData && !syncData;

  const [round, activeCreatureName, activeCreatureId] = getInitiative(battleData, true);
  const [creatures, creatureCount] = getCreatureList(battleData, true);
  const secondsElapsed = getSecondsElapsed(round);

  const onScrollActiveInitiative = () => {
    creaturesRef?.current?.scrollToCreature(activeCreatureId);
  };

  if (loading) {
    return <Loading />;
  }

  return (
    <>
      <BattleToolbar
        initiative={activeCreatureName}
        round={round}
        secondsElapsed={secondsElapsed}
        creatureCount={creatureCount}
        rulesSearchOpen={rulesSearchOpened}
        toggleRulesSearch={toggleRulesSearch}
        playerSession
        onScrollActiveInitiative={onScrollActiveInitiative}
      />
      {errors && (
        <Errors
          errors={['Error synchronising with Dungeon Master. Try refreshing the page.']}
          dismissErrors={() => setDismissedError(error)}
        />
      )}
      <div className="main-footer-wrapper">
        <RulesSearchBar rulesSearchOpened={rulesSearchOpened} onSearch={toggleRulesSearch} />
        <main className="main">
          <Title battleId={battleId} playerSession />
          <Creatures
            ref={creaturesRef}
            creatures={creatures}
            activeCreatureId={activeCreatureId}
            round={round}
            secondsElapsed={secondsElapsed}
            creatureManagement={{}}
            playerSession
          />
        </main>
        <Footer playerSession />
      </div>
    </>
  );
}

export default PlayerApp;
