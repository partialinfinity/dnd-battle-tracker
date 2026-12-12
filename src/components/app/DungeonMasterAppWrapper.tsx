import { useState, useMemo } from 'react';
import DungeonMasterApp from './DungeonMasterApp';
import { newBattleState } from '../../state/BattleManager';
import { autoLoad, useAutoSave } from '../../state/SaveManager';
import { isPrototypeActive } from '../../prototype-theme/PrototypeTheme';
import seedBattle from '../../prototype-theme/seedBattle';

export default function DungeonMasterAppWrapper() {
  // PROTOTYPE: the theme prototype opens on a realistic seeded battle.
  const initialState = useMemo(
    () => (isPrototypeActive() ? seedBattle() : autoLoad(newBattleState())),
    [],
  );
  const [state, setState] = useState(initialState);

  useAutoSave({
    state,
    setState,
  });

  return <DungeonMasterApp state={state} setState={setState} />;
}
