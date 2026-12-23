import { useRef, useState } from 'react';
import { Info, Keyboard } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import { hotkeys } from '../../../hotkeys/hotkeys';
import useWindowEvent from '../../widgets/useWindowEvent';
import usePresence, { POPOVER_EXIT } from '../../widgets/usePresence';
import HelpPanel from './HelpPanel';
import Shortcuts from './Shortcuts';
import About from './About';
import {
  HELP_PANEL_EVENT,
  openHelpPanel,
  useShortcutsAvailable,
  type HelpPanelName,
} from './helpRequest';

const titles: Record<HelpPanelName, string> = {
  shortcuts: 'Keyboard shortcuts',
  about: 'About D&D Battle Tracker',
};

// Where a `?` is something being typed, or belongs to an open dialog.
const keepsQuestionMark =
  'textarea, select, [contenteditable], [role="combobox"], [role="dialog"], [role="alertdialog"],' +
  ' input:not([type="checkbox"], [type="radio"], [type="button"])';

export default function Help({ playerSession }: { playerSession?: boolean }) {
  const [panel, setPanel] = useState<HelpPanelName | null>(null);
  // The panel to draw, kept while it leaves.
  const [shownPanel, setShownPanel] = useState<HelpPanelName>('about');
  const [mounted, leaving] = usePresence(panel !== null, POPOVER_EXIT);
  const returnTo = useRef<HTMLElement | null>(null);
  const shortcutsAvailable = useShortcutsAvailable();

  useWindowEvent(HELP_PANEL_EVENT, ({ detail }) => {
    returnTo.current = detail.returnTo;
    setShownPanel(detail.panel);
    setPanel(detail.panel);
  });
  useWindowEvent('keydown', (e) => {
    if (e.key !== hotkeys.showShortcuts || e.defaultPrevented) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement;
    if (target.closest(keepsQuestionMark)) return;
    e.preventDefault();
    openHelpPanel('shortcuts', target);
  });

  const close = (returnFocus: boolean) => {
    setPanel(null);
    if (returnFocus) returnTo.current?.focus();
  };

  const button = (name: HelpPanelName, label: string, Icon: typeof Info) => (
    <button
      type="button"
      className="help-button"
      aria-haspopup="dialog"
      onClick={(e) => openHelpPanel(name, e.currentTarget)}
    >
      <Icon {...iconProps} size={18} />
      {label}
    </button>
  );

  return (
    <>
      <div className="help-buttons">
        {shortcutsAvailable && button('shortcuts', 'Shortcuts', Keyboard)}
        {button('about', 'About', Info)}
      </div>
      {mounted && (
        <HelpPanel title={titles[shownPanel]} leaving={leaving} onClose={close}>
          {shownPanel === 'about' ? <About /> : <Shortcuts playerSession={playerSession} />}
        </HelpPanel>
      )}
    </>
  );
}
