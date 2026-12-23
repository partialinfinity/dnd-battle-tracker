import { useState } from 'react';
import isHotkey from 'is-hotkey';
import useWindowEvent from '../widgets/useWindowEvent';
import { hotkeys } from '../../hotkeys/hotkeys';

/** Whether the rules search is open, and what opens and closes it, as its hotkey does. */
export default function useRulesSearch(hotkeyEnabled = true) {
  const [open, setOpen] = useState(false);
  const toggle = () => setOpen((was) => !was);

  useWindowEvent(
    'keydown',
    (e) => {
      if (!isHotkey(hotkeys.rulesSearchBar, e)) return;
      e.preventDefault();
      toggle();
    },
    hotkeyEnabled,
  );

  return [open, toggle] as const;
}
