import { BookOpen, Bug, Tag } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import ExternalLink from '../ExternalLink';
import { appVersion, commitUrl, splitVersion } from '../../../version';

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

// Version 2026.12.14-2 (a1b2c3d) built at …, the commit linked.
function VersionInfo() {
  const { version, sha } = splitVersion(appVersion());
  return (
    <p className="info--version">
      {`Version ${version}`}
      {sha && (
        <>
          {' ('}
          <ExternalLink url={commitUrl(sha)}>{sha}</ExternalLink>
          {')'}
        </>
      )}
      {getBuildTime()}
    </p>
  );
}

const repository = 'https://github.com/partialinfinity/dnd-battle-tracker';

const links = [
  { label: 'README', url: `${repository}#readme`, Icon: BookOpen },
  { label: 'Releases', url: `${repository}/releases`, Icon: Tag },
  { label: 'Report a bug or suggest a feature', url: `${repository}/issues/new`, Icon: Bug },
];

export default function About() {
  return (
    <>
      <p>
        <strong>This project is maintained by partialinfinity.</strong> D&D Battle Tracker is a
        fast, modern combat tracker that works offline, shares battles privately with your players,
        and lets them manage their own creatures.
      </p>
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
      <div className="about--footnote">
        <p>
          This project is a fork of{' '}
          <ExternalLink url="https://github.com/Paul-Ladyman/dnd-battle-tracker">
            the original D&D Battle Tracker
          </ExternalLink>{' '}
          by <ExternalLink url="https://github.com/Paul-Ladyman">Paul Ladyman</ExternalLink>. Thank
          you, Paul!
        </p>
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
