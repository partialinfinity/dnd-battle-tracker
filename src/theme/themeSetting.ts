import { useLayoutEffect, useSyncExternalStore } from 'react';

/**
 * The theme setting, saved per device: follow the operating system, or force
 * the light or the dark theme. It is applied as `color-scheme` on :root, which
 * the design tokens' light-dark() colours follow.
 */
export type ThemeSetting = 'system' | 'light' | 'dark';

const key = 'theme';
const settings: ThemeSetting[] = ['system', 'light', 'dark'];
const listeners = new Set<() => void>();

const isThemeSetting = (value: unknown): value is ThemeSetting =>
  settings.includes(value as ThemeSetting);

export function getThemeSetting(): ThemeSetting {
  try {
    const saved = window.localStorage.getItem(key);
    return isThemeSetting(saved) ? saved : 'system';
  } catch {
    return 'system';
  }
}

// The browser bar follows the theme: the page background of each scheme.
const themeColors = { light: '#f4efe8', dark: '#16120f' };

function applyThemeColor(setting: ThemeSetting) {
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    const scheme = meta.media.includes('dark') ? 'dark' : 'light';
    meta.content = themeColors[setting === 'system' ? scheme : setting];
  });
}

export function applyThemeSetting(setting: ThemeSetting) {
  document.documentElement.style.colorScheme = setting === 'system' ? 'light dark' : setting;
  applyThemeColor(setting);
}

export function saveThemeSetting(setting: ThemeSetting) {
  try {
    window.localStorage.setItem(key, setting);
  } catch {
    // Without storage the setting lasts until the page closes.
  }
  applyThemeSetting(setting);
  listeners.forEach((listener) => listener());
}

export const nextThemeSetting = (setting: ThemeSetting): ThemeSetting =>
  settings[(settings.indexOf(setting) + 1) % settings.length];

export const themeSettingLabel = (setting: ThemeSetting) =>
  ({ system: 'System', light: 'Light', dark: 'Dark' })[setting];

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab on this device changed the setting.
  const onStorage = (e: StorageEvent) => {
    if (e.key === key) {
      applyThemeSetting(getThemeSetting());
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** The saved setting, applied to the page, and a function that moves to the next one. */
export function useThemeSetting(): [ThemeSetting, () => void] {
  const setting = useSyncExternalStore(subscribe, getThemeSetting, () => 'system' as const);

  useLayoutEffect(() => {
    applyThemeSetting(setting);
  }, [setting]);

  return [setting, () => saveThemeSetting(nextThemeSetting(setting))];
}
