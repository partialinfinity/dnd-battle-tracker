/** The version this build was given (vite.config.mts): YYYY.MM.DD-N+sha, YYYY.MM.DD-prN+sha or dev+sha. */
export function appVersion(): string {
  return __APP_VERSION__;
}

/** A version without its commit, and the commit it was built from, if known. */
export function splitVersion(full: string): { version: string; sha?: string } {
  const [version, sha] = full.split('+');
  return { version, sha: sha || undefined };
}

/** This copy's repository on the web (vite.config.mts), or empty when it isn't known. */
export function repositoryUrl(): string {
  return __REPOSITORY_URL__;
}

/** Where a commit can be seen, or undefined when the repository isn't known. */
export function commitUrl(sha: string): string | undefined {
  const repository = repositoryUrl();
  return repository ? `${repository}/commit/${sha}` : undefined;
}
