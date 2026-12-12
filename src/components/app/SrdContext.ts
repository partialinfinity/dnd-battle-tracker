import { createContext } from 'react';
import type { SpellList } from '../../domain/spellcasting';

export type Srd = { spellList: SpellList };

/** The SRD data the Dungeon Master app has loaded. */
const SrdContext = createContext<Srd | null>(null);
export default SrdContext;
