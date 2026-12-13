/**
 * How a sharing status reads at a glance, on the Dungeon Master's Share
 * button and on a Player's session pill alike: not sharing (idle), live,
 * waiting (Suspended, connecting, or the Dungeon Master away), or a problem.
 */
export type StatusTone = 'idle' | 'live' | 'waiting' | 'problem';
