import PlayerApp from './PlayerApp';
import usePlayerSession from './usePlayerSession';
import { shareLink } from '../../sharing/shareLink';
import type { ShareLinkReading } from '../../sharing/shareLink';

// A Player Session of one Shared Battle. A link that can't join one shows its
// problem straight away, with nothing to retry.
export default function PlayerAppWrapper({ link }: { link: ShareLinkReading }) {
  const { session, identity, sendIntent, chooseDisplayName, retry } = usePlayerSession(link);
  const join = link.kind === 'join' ? link : null;

  return (
    <PlayerApp
      battleId={join?.battleId ?? null}
      link={join && shareLink(window.location.href, join.battleId, join.battleKey).href}
      status={link.kind === 'join' ? session.status : link.kind}
      battle={session.battle}
      view={session.view}
      viewAwaited={session.viewAwaited}
      versionMismatch={session.versionMismatch}
      droppedUpdate={session.droppedUpdate}
      onIntent={sendIntent}
      onRetry={join ? retry : null}
      player={identity && { displayName: identity.displayName, onChooseName: chooseDisplayName }}
    />
  );
}
