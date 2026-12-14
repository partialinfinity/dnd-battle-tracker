/** The version this build was given (vite.config.mts): YYYY.MM.DD-N+sha, YYYY.MM.DD-prN+sha or dev+sha. */
export function appVersion(): string {
  return __APP_VERSION__;
}

/** A version without its commit, and the commit it was built from, if known. */
export function splitVersion(full: string): { version: string; sha?: string } {
  const [version, sha] = full.split('+');
  return { version, sha: sha || undefined };
}

export function commitUrl(sha: string): string {
  return `https://github.com/partialinfinity/dnd-battle-tracker/commit/${sha}`;
}
