import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './components/app/App';
import featureFlags from './featureFlags';

function getUrlParameter(name) {
  const cleanName = name.replace(/[[]/, '\\[').replace(/[\]]/, '\\]');
  const regex = new RegExp(`[\\?&]${cleanName}=([^&#]*)`);
  const results = regex.exec(window.location.search);
  return results === null ? undefined : decodeURIComponent(results[1].replace(/\+/g, ' '));
}

function setFeatureFlags() {
  featureFlags.forEach((flag) => {
    const value = getUrlParameter(flag);
    window[`FLAG_${flag}`] = value === 'true';
  });
}

function registerServiceworker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js');
  }
}

function render() {
  registerServiceworker();
  setFeatureFlags();
  const rootElement = document.getElementById('root');
  const root = createRoot(rootElement);
  root.render(<App />);
}

render();
