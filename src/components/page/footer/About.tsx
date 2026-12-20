import { BookOpen, Bug, Scale, Tag } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import ExternalLink from '../ExternalLink';
import { appVersion, commitUrl, repositoryUrl, splitVersion } from '../../../version';

function isValidDate(date: Date) {
  return !Number.isNaN(Date.parse(date as unknown as string));
}

function getBuildTime() {
  const buildTime = new Date(parseInt(String(__BUILD_TIME__), 10));
  if (!isValidDate(buildTime)) return '';

  const isoBuildTime = buildTime.toISOString();
  const formattedBuildTime = isoBuildTime.replace('T', ', ').replace('Z', '');
  return ` built at ${formattedBuildTime}.`;
}

// Version 2026.12.14-2 (a1b2c3d) built at …, the commit linked if the
// repository is known.
function VersionInfo() {
  const { version, sha } = splitVersion(appVersion());
  const url = sha && commitUrl(sha);
  return (
    <p className="info--version">
      {`Version ${version}`}
      {sha && (
        <>
          {' ('}
          {url ? <ExternalLink url={url}>{sha}</ExternalLink> : sha}
          {')'}
        </>
      )}
      {getBuildTime()}
    </p>
  );
}

// This copy's own links (scripts/repository.ts), none when its repository isn't known.
function repositoryLinks(repository: string) {
  if (!repository) return [];
  return [
    { label: 'README', url: `${repository}#readme`, Icon: BookOpen },
    { label: 'Releases', url: `${repository}/releases`, Icon: Tag },
    { label: 'Report a bug or suggest a feature', url: `${repository}/issues/new`, Icon: Bug },
    { label: 'MIT license', url: `${repository}/blob/HEAD/LICENSE`, Icon: Scale },
  ];
}

export default function About() {
  const maintainer = __MAINTAINER__;
  const links = repositoryLinks(repositoryUrl());
  return (
    <>
      <p>
        {maintainer && (
          <>
            <strong>{`This project is maintained by ${maintainer}.`}</strong>{' '}
          </>
        )}
        D&D Battle Tracker is a fast, modern combat tracker that works offline, shares battles
        privately with your players, and lets them manage their own creatures.
      </p>
      {links.length > 0 && (
        <ul className="about--links">
          {links.map(({ label, url, Icon }) => (
            <li key={label}>
              <ExternalLink url={url}>
                <Icon {...iconProps} size={18} />
                {label}
              </ExternalLink>
            </li>
          ))}
        </ul>
      )}
      <div className="about--footnote">
        <p>
          Icons: <ExternalLink url="https://lucide.dev/">Lucide</ExternalLink> (
          <ExternalLink url="https://lucide.dev/license">ISC license</ExternalLink>); d20 by
          Delapouite and dragon head by Lorc from{' '}
          <ExternalLink url="https://game-icons.net/">game-icons.net</ExternalLink> (
          <ExternalLink url="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</ExternalLink>
          ).
        </p>
        <VersionInfo />
      </div>
    </>
  );
}
