import {
  useEffect,
  useEffectEvent,
  useCallback,
  useRef,
  useMemo,
  useState,
  Suspense,
  lazy,
} from 'react';
import isHotkey from 'is-hotkey';
import '../App.css';
import BattleToolbar from '../page/BattleToolbar';
import Title from '../page/Title';
import AriaAnnouncements from '../page/AriaAnnouncements';
import RulesSearchBar from '../page/RulesSearchBar';
import { resetBattle } from '../../state/BattleManager';
import useDungeonMasterSharing from '../../sharing/useDungeonMasterSharing';
import { nextInitiative, getInitiative } from '../../state/InitiativeManager';
import { getCreatureList, unselectAll } from '../../state/CreatureListManager';
import getSecondsElapsed from '../../state/TimeManager';
import { save, load } from '../../state/SaveManager';
import Errors from '../error/Errors';
import { hotkeys } from '../../hotkeys/hotkeys';
import BattleManagerContext from './BattleManagerContext';
import { findCreatureWithError, battleHasErrors, dismissErrors } from '../../state/ErrorManager';
import { getSpellList, SpellList } from '../../domain/spellcasting';
import SrdContext from './SrdContext';
import Loading from './Loading';
import ViewSwitcher from '../view/ViewSwitcher';
import InitiativeView from '../view/InitiativeView';
import ViewError from '../view/ViewError';
import { createCreatureManagement, type UpdateBattle } from './creatureManagement';
import type { CreaturesHandle } from '../page/Creatures';
import type { Battle } from '../../domain/types';
import { SharingSlot, reportTurn } from '../../prototype-sharing/PrototypeSharing';

const DungeonMasterTips = lazy(async () => {
  try {
    return await import('../view/DungeonMasterTips');
  } catch {
    return { default: ViewError };
  }
});

function DungeonMasterApp({
  state,
  setState,
}: {
  state: Battle;
  setState: React.Dispatch<React.SetStateAction<Battle>>;
}) {
  // Searching spells finds none until the SRD's spell list has loaded.
  const [spellList, setSpellList] = useState(() => new SpellList([]));
  const [rulesSearchOpened, setRulesSearchOpened] = useState(false);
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

  const hotKeyHandler = (e: KeyboardEvent) => {
    if (isHotkey(hotkeys.nextInitiative, e)) {
      updateBattle(nextInitiative)();
    }

    if (isHotkey(hotkeys.rulesSearchBar, e)) {
      e.preventDefault();
      toggleRulesSearch();
    }
  };

  const errors = battleHasErrors(state);
  const errorCreatureId = findCreatureWithError(state);

  const [round, activeCreatureName, activeCreatureId] = getInitiative(state);
  const [creatures, creatureCount] = getCreatureList(state);
  const secondsElapsed = getSecondsElapsed(round);
  const { sharing, ariaAnnouncements, battleId, focusedCreature } = state;
  const sharingControls = useDungeonMasterSharing(state, setState);
  // PROTOTYPE: the sharing placements react to the turn.
  useEffect(() => reportTurn(round, activeCreatureName), [round, activeCreatureName]);
  const selectedCreatureCount = creatures.filter(({ selected }) => selected).length;

  useEffect(() => {
    getSpellList().then(setSpellList);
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

  const srd = useMemo(() => ({ spellList }), [spellList]);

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

  useEffect(() => {
    if (errorCreatureId !== null && errorCreatureId >= 0 && creaturesRef.current) {
      creaturesRef.current.scrollToCreature(errorCreatureId);
    }
  }, [errorCreatureId]);

  const views = [
    {
      id: 'initiative',
      title: 'Initiative',
      content: (
        <InitiativeView
          updateBattle={updateBattle}
          creaturesRef={creaturesRef}
          creatures={creatures}
          activeCreatureId={activeCreatureId}
          errorCreatureId={errorCreatureId}
          focusedCreature={focusedCreature}
          round={round}
          secondsElapsed={secondsElapsed}
          creatureManagement={creatureManagement}
          selectedCreatureCount={selectedCreatureCount}
        />
      ),
    },
    {
      id: 'dmtips',
      title: 'DM Tips',
      content: (
        <Suspense fallback={<Loading />}>
          <DungeonMasterTips />
        </Suspense>
      ),
    },
  ];

  return (
    <SrdContext.Provider value={srd}>
      <BattleManagerContext.Provider value={battleManagement}>
        <BattleToolbar
          initiative={activeCreatureName}
          round={round}
          secondsElapsed={secondsElapsed}
          creatureCount={creatureCount}
          nextInitiative={updateBattle(nextInitiative)}
          sharing={sharing}
          rulesSearchOpen={rulesSearchOpened}
          toggleRulesSearch={toggleRulesSearch}
          onScrollActiveInitiative={onScrollActiveInitiative}
          selectedCreatureCount={selectedCreatureCount}
          unselectAll={updateBattle(unselectAll)}
        />
        {errors && <Errors errors={state.errors} dismissErrors={updateBattle(dismissErrors)} />}
        <AriaAnnouncements announcements={ariaAnnouncements} />
        <div className="main-footer-wrapper">
          <SharingSlot slot="belowToolbar" />
          <RulesSearchBar rulesSearchOpened={rulesSearchOpened} onSearch={toggleRulesSearch} />
          <Title battleId={battleId} sharing={sharing} sharingNotice={sharingControls.notice} />
          <SharingSlot slot="title" />
          <ViewSwitcher views={views} />
          <SharingSlot slot="float" />
        </div>
      </BattleManagerContext.Provider>
    </SrdContext.Provider>
  );
}

export default DungeonMasterApp;
