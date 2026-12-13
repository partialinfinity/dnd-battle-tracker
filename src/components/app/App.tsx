import { Suspense, lazy } from 'react';
import DungeonMasterAppWrapper from './DungeonMasterAppWrapper';
import ErrorBoundary from '../error/ErrorBoundary';
import Loading from './Loading';
import { readShareLink } from '../../sharing/shareLink';
import { useThemeSetting } from '../../theme/themeSetting';

const PlayerAppWrapper = lazy(() => import('./PlayerAppWrapper'));
// PROTOTYPE (player-control): /?proto=player&variant=A|B|C, dev only.
const PrototypePlayer = lazy(() => import('../../prototype-player/PrototypePlayer'));
const protoPlayer =
  import.meta.env.DEV && new URLSearchParams(window.location.search).get('proto') === 'player';

// A share link (?battle=) opens a Player Session; the bare address always
// opens the Dungeon Master app. While sharing is compiled out (the Offline
// Download), every address opens the Dungeon Master app.
function sharedBattleLink() {
  if (!__SHARING__) return null;
  return readShareLink(window.location.href);
}

export default function App() {
  // The saved theme applies to the Dungeon Master app and the Player Session.
  useThemeSetting();
  const link = sharedBattleLink();

  return (
    <ErrorBoundary>
      {protoPlayer ? (
        <Suspense fallback={<Loading />}>
          <PrototypePlayer />
        </Suspense>
      ) : link ? (
        <Suspense fallback={<Loading />}>
          <PlayerAppWrapper link={link} />
        </Suspense>
      ) : (
        <DungeonMasterAppWrapper />
      )}
    </ErrorBoundary>
  );
}
