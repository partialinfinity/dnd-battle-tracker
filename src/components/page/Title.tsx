import ExternalLink from './ExternalLink';

// The Dungeon Master's page title. A Player Session's title sits in its
// toolbar (player/PlayerToolbar), and sharing lives in the Share button.
export default function Title({ error }: { error?: boolean }) {
  const subtitle = error ? 'Something went wrong!' : null;
  const titleClasses = `main-title ${subtitle ? 'main-title__short' : ''}`;

  return (
    <>
      <h1 className={titleClasses}>
        <ExternalLink url="/">D&D Battle Tracker</ExternalLink>
      </h1>
      {subtitle && <h2 className="sub-title">{subtitle}</h2>}
    </>
  );
}
