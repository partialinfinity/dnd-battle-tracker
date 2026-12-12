import React from 'react';
import DungeonMasterAppWrapper from './DungeonMasterAppWrapper';
import ErrorBoundary from '../error/ErrorBoundary';

// While sharing is compiled out (__SHARING__ is false), an old `?battle=`
// Player session link opens the Dungeon Master app. The Sharing spec
// routes it to the Player view again, behind the same flag.
export default function App() {
  return (
    <ErrorBoundary>
      <DungeonMasterAppWrapper />
    </ErrorBoundary>
  );
}
