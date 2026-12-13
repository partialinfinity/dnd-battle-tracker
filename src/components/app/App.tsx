import { Suspense, lazy } from 'react';
import DungeonMasterAppWrapper from './DungeonMasterAppWrapper';
import ErrorBoundary from '../error/ErrorBoundary';
import Loading from './Loading';
import { parseBattleId } from '../../sharing/battleId';
import { useThemeSetting } from '../../theme/themeSetting';

const PlayerAppWrapper = lazy(() => import('./PlayerAppWrapper'));

// A share link (?battle=) opens a Player Session; the bare address always
// opens the Dungeon Master app. While sharing is compiled out (the Offline
// Download), every address opens the Dungeon Master app.
function sharedBattleLink() {
  if (!__SHARING__) return null;
  const battle = new URLSearchParams(window.location.search).get('battle');
  if (battle === null) return null;
  return { battleId: parseBattleId(battle) };
}

export default function App() {
  // The saved theme applies to the Dungeon Master app and the Player Session.
  useThemeSetting();
  const link = sharedBattleLink();

  return (
    <ErrorBoundary>
      {link ? (
        <Suspense fallback={<Loading />}>
          <PlayerAppWrapper battleId={link.battleId} />
        </Suspense>
      ) : (
        <DungeonMasterAppWrapper />
      )}
    </ErrorBoundary>
  );
}
