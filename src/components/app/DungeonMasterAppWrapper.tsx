import { useState } from 'react';
import DungeonMasterApp from './DungeonMasterApp';
import { newBattleState } from '../../state/BattleManager';
import { autoLoad, useAutoSave } from '../../state/SaveManager';

export default function DungeonMasterAppWrapper() {
  const [state, setState] = useState(() => autoLoad(newBattleState()));

  useAutoSave({
    state,
    setState,
  });

  return <DungeonMasterApp state={state} setState={setState} />;
}
