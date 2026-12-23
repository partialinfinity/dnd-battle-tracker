import { createContext, useContext } from 'react';

/** What the battle menu and the Share button may do to the whole Battle. */
export type BattleManagement = {
  /** Resolves to whether sharing started. */
  startSharing: () => Promise<boolean>;
  suspendSharing: () => void;
  resumeSharing: () => Promise<void>;
  stopSharing: () => Promise<void>;
  resetBattle: () => void;
  saveBattle: () => void;
  loadBattle: (file: Blob) => Promise<void>;
};

/** Provided by the Dungeon Master app; a Player Session has none. */
const BattleManagerContext = createContext<BattleManagement | null>(null);
export default BattleManagerContext;

/** For what only the Dungeon Master app shows: it throws anywhere else. */
export function useBattleManager(): BattleManagement {
  const battleManager = useContext(BattleManagerContext);
  if (!battleManager) throw new Error('useBattleManager is for the Dungeon Master app');
  return battleManager;
}
