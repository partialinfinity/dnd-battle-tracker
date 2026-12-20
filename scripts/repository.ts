// Who this copy of the Battle Tracker belongs to, for the About panel, the
// error footer and the version's commit link (vite.config.mts). A fork gets
// its own values from GitHub Actions, or locally from its `origin` remote,
// with no code edits. Nothing here falls back to the upstream repository.

/** The build's environment: GitHub Actions' variables, and the `origin` remote's URL. */
export interface Source {
  GITHUB_SERVER_URL?: string;
  GITHUB_REPOSITORY?: string;
  GITHUB_REPOSITORY_OWNER?: string;
  MAINTAINER_NAME?: string;
  origin?: string;
}

/** The repository's web address, or empty when it can't be told. */
export function repositoryUrl(source: Source): string {
  const { GITHUB_SERVER_URL: server, GITHUB_REPOSITORY: repository } = source;
  if (server && repository) return `${server}/${repository}`;
  const remote = parseRemote(source.origin);
  return remote ? `https://${remote.host}/${remote.owner}/${remote.name}` : '';
}

// A git remote's host, owner and repository name: HTTPS (credentials dropped),
// ssh:// or scp-style git@host:owner/name, with or without .git.
export function parseRemote(url = ''): { host: string; owner: string; name: string } | undefined {
  const match =
    /^(?:https?|ssh|git):\/\/(?:[^@/]+@)?([^/:]+)(?::\d+)?\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(
      url.trim(),
    ) ?? /^[^@/]+@([^:/]+):([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(url.trim());
  if (!match) return undefined;
  const [, host, owner, name] = match;
  return { host, owner, name };
}

/** Who maintains this copy, or empty when it can't be told. */
export function maintainer(source: Source): string {
  return (
    source.MAINTAINER_NAME?.trim() ||
    source.GITHUB_REPOSITORY_OWNER ||
    parseRemote(source.origin)?.owner ||
    ''
  );
}
