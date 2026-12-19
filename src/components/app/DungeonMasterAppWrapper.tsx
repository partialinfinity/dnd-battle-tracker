import { useState, useMemo } from 'react';
import DungeonMasterApp from './DungeonMasterApp';
import { newBattleState } from '../../state/BattleManager';
import { autoLoad, useAutoSave } from '../../state/SaveManager';
import { isPrototypeTracking, seedBattle } from '../../prototype-tracking/store';

export default function DungeonMasterAppWrapper() {
  const initialState = useMemo(
    () => (isPrototypeTracking() ? seedBattle() : autoLoad(newBattleState())),
    [],
  );
  const [state, setState] = useState(initialState);

  useAutoSave({
    state: isPrototypeTracking() ? { ...state, autoSaveError: true } : state,
    setState,
  });

  return <DungeonMasterApp state={state} setState={setState} />;
}
