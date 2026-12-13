import ExternalLink from '../ExternalLink';
import Help from './Help';

function Footer({ playerSession, error }: { playerSession?: boolean; error?: boolean }) {
  return (
    <footer className="footer-text" role="contentinfo">
      {error && (
        <p>
          Bugs can be reported through{' '}
          <ExternalLink url="https://github.com/partialinfinity/dnd-battle-tracker/issues/new">
            Github issues
          </ExternalLink>
          .
        </p>
      )}
      <p>
        D&D Battle Tracker is an initiative and combat tracker tool for Dungeons & Dragons 5th
        Edition (D&D 5e).
      </p>
      {!error && <Help playerSession={playerSession} />}
    </footer>
  );
}

export default Footer;
