import { createContext } from 'react';

/** Whether this device loads the SRD: the Dungeon Master's does, and a Controller's. */
const SrdContext = createContext(false);
export default SrdContext;
