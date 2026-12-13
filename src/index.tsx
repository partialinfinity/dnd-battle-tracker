import { createRoot } from 'react-dom/client';
import App from './components/app/App';
import featureFlags from './featureFlags';
import { setupPrototypeTheme } from './prototype-theme/PrototypeTheme';
import { PrototypeSwitcher, setupPrototypeActive } from './prototype-active/PrototypeActive';
import PrototypeIcons, { isPrototypeIcons } from './prototype-icons/PrototypeIcons';
import PrototypeCards, { isPrototypeCards } from './prototype-cards/PrototypeCards';
import PrototypePlayer, { isPrototypePlayer } from './prototype-player/PrototypePlayer';
import PrototypeMotion, { isPrototypeMotion } from './prototype-motion/PrototypeMotion';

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
  registerServiceworker();
  setFeatureFlags();
  const rootElement = document.getElementById('root')!;
  const root = createRoot(rootElement);
  if (isPrototypeMotion()) {
    root.render(<PrototypeMotion />);
    return;
  }
  if (isPrototypePlayer()) {
    root.render(<PrototypePlayer />);
    return;
  }
  if (isPrototypeCards()) {
    root.render(<PrototypeCards />);
    return;
  }
  if (isPrototypeIcons()) {
    root.render(<PrototypeIcons />);
    return;
  }
  setupPrototypeTheme();
  setupPrototypeActive();
  root.render(
    <>
      <App />
      <PrototypeSwitcher />
    </>,
  );
}

render();
