/**
 * The shape of a saved Battle. Raise it only when a change to Battle means an
 * older save can no longer be loaded; a save with a different number is
 * refused. It starts at 5, the major version of every save written while the
 * battle tracker's version was semver 5.x, so those saves keep loading.
 */
export const SAVE_FORMAT_VERSION = 5;

/**
 * The save format of a loaded Battle: its saveFormatVersion, or for a save
 * from before that field, its battleTrackerVersion's major version.
 */
export function loadedSaveFormat(loaded: Record<string, unknown>): number | undefined {
  const { saveFormatVersion, battleTrackerVersion } = loaded;
  if (typeof saveFormatVersion === 'number') return saveFormatVersion;
  if (typeof battleTrackerVersion !== 'string') return undefined;
  const major = Number(battleTrackerVersion.split('.')[0]);
  return Number.isInteger(major) ? major : undefined;
}
