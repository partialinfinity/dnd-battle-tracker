import { createRoot } from 'react-dom/client';
import App from './components/app/App';
import featureFlags from './featureFlags';
import { applyThemeSetting, getThemeSetting } from './theme/themeSetting';
import './styles/index.css';
import { PrototypeSwitcher } from './prototype-control/PrototypeControl';

function getUrlParameter(name: string) {
  const cleanName = name.replace(/[[]/, '\\[').replace(/[\]]/, '\\]');
  const regex = new RegExp(`[\\?&]${cleanName}=([^&#]*)`);
  const results = regex.exec(window.location.search);
  return results === null ? undefined : decodeURIComponent(results[1].replace(/\+/g, ' '));
}

function setFeatureFlags() {
  featureFlags.forEach((flag) => {
    const value = getUrlParameter(flag);
    (window as unknown as Record<string, boolean>)[`FLAG_${flag}`] = value === 'true';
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
    <>
      <App />
      <PrototypeSwitcher />
    </>,
  );
}

render();
