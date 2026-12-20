/**
 * How many announcements the Battle keeps. A screen reader reads each line
 * as it is added, so older ones are only memory, and a Controller's edits
 * would otherwise grow the list without end.
 */
export const MAX_ANNOUNCEMENTS = 10;

/** The announcements with these lines added, keeping only the latest. */
export const addAnnouncements = (current: string[], added: string | string[]): string[] =>
  current.concat(added).slice(-MAX_ANNOUNCEMENTS);
