import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './components/app/App';
import featureFlags from './featureFlags';
import { applyThemeSetting, getThemeSetting } from './theme/themeSetting';
import './styles/index.css';

function setFeatureFlags() {
  const parameters = new URLSearchParams(window.location.search);
  featureFlags.forEach((flag) => {
    (window as unknown as Record<string, boolean>)[`FLAG_${flag}`] =
      parameters.get(flag) === 'true';
  });
}

function registerServiceworker() {
  // The Offline Download opens from disk, where there is no service worker.
  if (window.location.protocol === 'file:') return;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js');
  }
}

function render() {
  // Before the first paint, so a saved theme never flashes the other one.
  applyThemeSetting(getThemeSetting());
  registerServiceworker();
  setFeatureFlags();
  const rootElement = document.getElementById('root')!;
  const root = createRoot(rootElement);
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

render();
