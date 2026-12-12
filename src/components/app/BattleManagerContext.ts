import { createContext } from 'react';

/** What the battle menu may do to the whole Battle. */
export type BattleManagement = {
  startSharing: () => void;
  suspendSharing: () => void;
  resumeSharing: () => void;
  stopSharing: () => void;
  resetBattle: () => void;
  saveBattle: () => void;
  loadBattle: (file: Blob) => Promise<void>;
};

/** Provided by the Dungeon Master app; a Player Session has none. */
const BattleManagerContext = createContext<BattleManagement | null>(null);
export default BattleManagerContext;
