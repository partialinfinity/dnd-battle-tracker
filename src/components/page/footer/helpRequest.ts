// The footer holds the shortcuts and About panels; the battle menu, up in the
// toolbar, asks for one of them through a window event.

import useMediaQuery from '../../widgets/useMediaQuery';

export type HelpPanelName = 'shortcuts' | 'about';

/** `returnTo` takes focus back when the panel closes. */
export type HelpPanelRequest = { panel: HelpPanelName; returnTo: HTMLElement | null };

export const HELP_PANEL_EVENT = 'help-panel';

declare global {
  interface WindowEventMap {
    [HELP_PANEL_EVENT]: CustomEvent<HelpPanelRequest>;
  }
}

export function openHelpPanel(panel: HelpPanelName, returnTo: HTMLElement | null) {
  window.dispatchEvent(
    new CustomEvent<HelpPanelRequest>(HELP_PANEL_EVENT, { detail: { panel, returnTo } }),
  );
}

/** False on a phone or tablet with nothing but its touchscreen, so no keyboard to speak of. */
export function useShortcutsAvailable() {
  return !useMediaQuery('(pointer: coarse) and (not (any-pointer: fine))');
}
