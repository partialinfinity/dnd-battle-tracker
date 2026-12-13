import ExternalLink from '../ExternalLink';
import packageInfo from '../../../../package.json';

function isValidDate(date: Date) {
  return !Number.isNaN(Date.parse(date as unknown as string));
}

function getVersionInfo() {
  const version = `Version ${packageInfo.version}`;
  const buildTime = new Date(parseInt(String(__BUILD_TIME__), 10));

  if (!isValidDate(buildTime)) return version;

  const isoBuildTime = buildTime.toISOString();
  const formattedBuildTime = isoBuildTime.replace('T', ', ').replace('Z', '');
  return `${version} built at ${formattedBuildTime}.`;
}

export default function Info() {
  return (
    <>
      <p>
        Track the initiative and status of every creature in combat with this D&D 5e combat tracker.
      </p>
      <p>
        D&D Battle Tracker was created by{' '}
        <ExternalLink url="https://github.com/Paul-Ladyman">Paul Ladyman</ExternalLink> (
        <ExternalLink url="https://github.com/Paul-Ladyman/dnd-battle-tracker">
          original project
        </ExternalLink>
        ). Thank you, Paul! This fork is maintained by partialinfinity. It hosts the app on
        Cloudflare, rebuilt sharing, and is giving the app a modern redesign.
      </p>
      <p>
        More info:{' '}
        <ExternalLink url="https://github.com/partialinfinity/dnd-battle-tracker#readme">
          README
        </ExternalLink>
        {' · '}
        <ExternalLink url="https://github.com/partialinfinity/dnd-battle-tracker/releases">
          Releases
        </ExternalLink>
        {' · '}
        <ExternalLink url="https://github.com/partialinfinity/dnd-battle-tracker/issues/new">
          Report a bug or suggest a feature
        </ExternalLink>
      </p>
      <p>
        Icons: <ExternalLink url="https://lucide.dev/">Lucide</ExternalLink> (
        <ExternalLink url="https://lucide.dev/license">ISC license</ExternalLink>); d20 by
        Delapouite and dragon head by Lorc from{' '}
        <ExternalLink url="https://game-icons.net/">game-icons.net</ExternalLink> (
        <ExternalLink url="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</ExternalLink>).
      </p>
      <p className="info--version">{getVersionInfo()}</p>
    </>
  );
}
