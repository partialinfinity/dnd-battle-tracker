import React, { useState, useMemo } from 'react';
import DungeonMasterApp from './DungeonMasterApp';
import { newBattleState } from '../../state/BattleManager';
import { autoLoad, useAutoSave } from '../../state/SaveManager';

export default function DungeonMasterAppWrapper() {
  const initialState = useMemo(() => autoLoad(newBattleState()), []);
  const [state, setState] = useState(initialState);

  useAutoSave({
    state,
    setState,
  });

  return (
    <DungeonMasterApp
      state={state}
      setState={setState}
    />
  );
}
