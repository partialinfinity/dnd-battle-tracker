import ExternalLink from '../ExternalLink';
import { repositoryUrl } from '../../../version';
import Help from './Help';

function Footer({ playerSession, error }: { playerSession?: boolean; error?: boolean }) {
  const repository = repositoryUrl();
  return (
    <footer className="footer-text" role="contentinfo">
      {error && repository && (
        <p>
          Bugs can be reported through{' '}
          <ExternalLink url={`${repository}/issues/new`}>GitHub issues</ExternalLink>.
        </p>
      )}
      {!error && <Help playerSession={playerSession} />}
    </footer>
  );
}

export default Footer;
