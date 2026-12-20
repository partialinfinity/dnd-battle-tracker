import { flushSync } from 'react-dom';
import { useEffect, useEffectEvent, useCallback, useRef, useMemo, useState } from 'react';
import isHotkey from 'is-hotkey';
import BattleToolbar from '../page/BattleToolbar';
import Title from '../page/Title';
import { backTurn, startTurn } from '../../prototype-reaction/reaction';
import PrototypeSwitcher from '../../prototype-card-rows/Switcher';
import ShareControl from '../page/sharing/ShareControl';
import PlayersControl from '../page/sharing/PlayersControl';
import SharingNoticeBar from '../page/sharing/SharingNoticeBar';
import AriaAnnouncements from '../page/AriaAnnouncements';
import RulesSearchBar from '../page/RulesSearchBar';
import { resetBattle } from '../../state/BattleManager';
import useDungeonMasterSharing from '../../sharing/useDungeonMasterSharing';
import { nextInitiative, previousInitiative, getInitiative } from '../../state/InitiativeManager';
import { legendaryCues, type LegendaryCue } from '../../state/LegendaryManager';
import { missingInitiative, rollRemainingInitiative } from '../../state/InitiativeEntry';
import { focusInitiative, focusStartButton } from '../page/initiativeFocus';
import { getTurnPositions } from '../../state/turnPositions';
import { getCreatureList, unselectAll } from '../../state/CreatureListManager';
import getSecondsElapsed from '../../state/TimeManager';
import { save, load } from '../../state/SaveManager';
import Errors from '../error/Errors';
import { hotkeys } from '../../hotkeys/hotkeys';
import BattleManagerContext from './BattleManagerContext';
import { battleHasErrors, dismissErrors } from '../../state/ErrorManager';
import { listSpells } from '../../srd';
import SrdContext from './SrdContext';
import { controlledCounts } from '../../state/ControlManager';
import ControlContext, { type ControlManagement } from './ControlContext';
import InitiativeView from '../view/InitiativeView';
import SelectionBar, { type SelectionManagement } from '../page/SelectionBar';
import {
  damageSelected,
  healSelected,
  removeSelected,
  setSelectedDown,
  setSelectedHidden,
  setSelectedLocked,
  toggleConditionOnSelected,
} from '../../state/SelectionManager';
import { createCreatureManagement, type UpdateBattle } from './creatureManagement';
import type { CreaturesHandle } from '../page/Creatures';
import type { Battle } from '../../domain/types';

const NO_RELEASES = {};

function DungeonMasterApp({
  state,
  setState,
}: {
  state: Battle;
  setState: React.Dispatch<React.SetStateAction<Battle>>;
}) {
  const [rulesSearchOpened, setRulesSearchOpened] = useState(false);
  // The Share popover: opened by the Dungeon Master, or by itself once sharing
  // starts. Either way it closes on the next turn.
  const [shareOpen, setShareOpen] = useState(false);
  const [shareJustStarted, setShareJustStarted] = useState(false);
  const creaturesRef = useRef<CreaturesHandle>(null);

  const toggleRulesSearch = () => {
    setRulesSearchOpened((prev) => !prev);
  };

  const updateBattle = useCallback<UpdateBattle>(
    (update) =>
      (...args) => {
        setState((prevState) => update(prevState, ...args));
      },
    [setState],
  );

  // Start (or Next) sends focus to the first Creature missing initiative, if any.
  const missing = missingInitiative(state.creatures);
  const onNext = () => {
    if (missing.length > 0) focusInitiative(missing[0].id);
    else updateBattle((battle: Battle) => startTurn(battle, nextInitiative(battle)))();
  };

  const onPrevious = updateBattle((battle: Battle) => backTurn(battle, previousInitiative(battle)));

  const selection: SelectionManagement = {
    damage: updateBattle(damageSelected),
    heal: updateBattle(healSelected),
    toggleCondition: updateBattle(toggleConditionOnSelected),
    setDown: updateBattle(setSelectedDown),
    setLocked: updateBattle(setSelectedLocked),
    setHidden: updateBattle(setSelectedHidden),
    remove: updateBattle(removeSelected),
    unselectAll: updateBattle(unselectAll),
  };

  const rollTheRest = () => {
    flushSync(() => updateBattle(rollRemainingInitiative)());
    focusStartButton();
  };

  const hotKeyHandler = (e: KeyboardEvent) => {
    if (isHotkey(hotkeys.nextInitiative, e)) {
      onNext();
    }

    if (isHotkey(hotkeys.previousInitiative, e)) {
      e.preventDefault();
      onPrevious();
    }

    if (isHotkey(hotkeys.rulesSearchBar, e)) {
      e.preventDefault();
      toggleRulesSearch();
    }
  };

  const errors = battleHasErrors(state);

  const [round, activeCreatureName, activeCreatureId] = getInitiative(state);
  const [creatures, creatureCount] = getCreatureList(state);
  // Creatures that can take a Legendary Action as this turn ends, in initiative order.
  const cuedCreatures = legendaryCues(state);
  const legendaryCue: LegendaryCue | null =
    cuedCreatures.length > 0
      ? { turnOf: activeCreatureName, creatureIds: cuedCreatures.map(({ id }) => id) }
      : null;
  const secondsElapsed = getSecondsElapsed(round);
  const { sharing, ariaAnnouncements, battleId, focusedCreature } = state;
  const sharingControls = useDungeonMasterSharing(state, setState);
  const selectedCreatureCount = creatures.filter(({ selected }) => selected).length;

  // Loaded ahead of any search, so the spells are saved for use offline. A
  // failure shows where spells are searched.
  useEffect(() => {
    listSpells().catch(() => {});
  }, []);

  const onHotKey = useEffectEvent((e: KeyboardEvent) => hotKeyHandler(e));

  useEffect(() => {
    if (selectedCreatureCount === 0) {
      const listener = (e: KeyboardEvent) => onHotKey(e);
      window.addEventListener('keydown', listener);
      return () => window.removeEventListener('keydown', listener);
    }
    return () => {};
  }, [selectedCreatureCount]);

  const creatureManagement = createCreatureManagement(updateBattle);

  const battleManagement = useMemo(
    () => ({
      startSharing: sharingControls.start,
      suspendSharing: sharingControls.suspend,
      resumeSharing: sharingControls.resume,
      stopSharing: sharingControls.stop,
      resetBattle: updateBattle(resetBattle),
      saveBattle: updateBattle(save),
      loadBattle: async (file: Blob) => {
        const newState = await load(state, file);
        setState(newState);
      },
    }),
    [state, setState, updateBattle, sharingControls],
  );

  // Control is granted only while the Battle is shared, Suspended included.
  const { players, grant, revoke, giveBack, dismissRelease } = sharingControls;
  const shared = __SHARING__ && sharing !== 'notShared';
  const control = useMemo<ControlManagement | null>(() => {
    if (!shared) return null;
    const counts = controlledCounts(state.creatures);
    return {
      players,
      grant,
      revoke,
      controlledCount: (id) => counts.get(id) ?? 0,
      releases: state.releases ?? NO_RELEASES,
      giveBack,
      dismissRelease,
    };
  }, [shared, players, grant, revoke, giveBack, dismissRelease, state.creatures, state.releases]);

  const onScrollActiveInitiative = () => {
    if (creaturesRef.current) {
      creaturesRef.current.scrollToCreature(activeCreatureId);
    }
  };

  useEffect(() => {
    if (creaturesRef.current) {
      creaturesRef.current.scrollToCreature(activeCreatureId);
    }
  }, [activeCreatureId]);

  // The next turn closes the Share popover.
  const turnKey = `${round}:${activeCreatureId}`;
  const [shareTurn, setShareTurn] = useState(turnKey);
  if (shareTurn !== turnKey) {
    setShareTurn(turnKey);
    setShareOpen(false);
    setShareJustStarted(false);
  }

  const closeShare = useCallback(() => {
    setShareOpen(false);
    setShareJustStarted(false);
  }, []);

  const shareControl = (__SHARING__ || __OFFLINE__) && (
    <>
      {control && (
        <PlayersControl
          players={control.players}
          creatures={state.creatures}
          onGrant={control.grant}
          onRevoke={control.revoke}
        />
      )}
      <ShareControl
        sharing={sharing}
        notice={sharingControls.notice}
        battleId={battleId}
        battleKey={sharingControls.battleKey}
        open={shareOpen}
        justStarted={shareJustStarted && sharing !== 'notShared'}
        onOpen={() => setShareOpen(true)}
        onClose={closeShare}
        onStarted={() => setShareJustStarted(true)}
      />
    </>
  );

  return (
    <SrdContext.Provider value>
      <ControlContext.Provider value={control}>
        <BattleManagerContext.Provider value={battleManagement}>
          <BattleToolbar
            initiative={activeCreatureName}
            round={round}
            secondsElapsed={secondsElapsed}
            creatureCount={creatureCount}
            nextInitiative={onNext}
            previousInitiative={onPrevious}
            missingInitiative={missing.length}
            legendaryCueNames={cuedCreatures.map(({ name }) => name)}
            shareControl={shareControl}
            rulesSearchOpen={rulesSearchOpened}
            toggleRulesSearch={toggleRulesSearch}
            onScrollActiveInitiative={onScrollActiveInitiative}
          />
          {errors && <Errors errors={state.errors} dismissErrors={updateBattle(dismissErrors)} />}
          <AriaAnnouncements announcements={ariaAnnouncements} />
          {import.meta.env.DEV && (
            <PrototypeSwitcher empty={creatures.length === 0} setState={setState} />
          )}
          <div className="main-footer-wrapper">
            <SelectionBar creatures={state.creatures} selection={selection} />
            <SharingNoticeBar
              sharing={sharing}
              notice={sharingControls.notice}
              panelShown={shareOpen || shareJustStarted}
              onOpen={() => setShareOpen(true)}
            />
            <RulesSearchBar rulesSearchOpened={rulesSearchOpened} onSearch={toggleRulesSearch} />
            <Title blurb={creatures.length === 0} />
            <InitiativeView
              updateBattle={updateBattle}
              creaturesRef={creaturesRef}
              creatures={creatures}
              activeCreatureId={activeCreatureId}
              turnPositions={getTurnPositions(state)}
              rechargePrompts={state.rechargePrompts}
              legendaryCue={legendaryCue}
              focusedCreature={focusedCreature}
              round={round}
              secondsElapsed={secondsElapsed}
              creatureManagement={creatureManagement}
              selectedCreatureCount={selectedCreatureCount}
              rollTheRest={rollTheRest}
            />
          </div>
        </BattleManagerContext.Provider>
      </ControlContext.Provider>
    </SrdContext.Provider>
  );
}

export default DungeonMasterApp;
