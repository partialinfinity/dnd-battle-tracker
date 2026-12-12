import {
  hotkeys,
  hotkeyDescriptions,
  playerSessionHotkeyDescriptions,
} from '../../../hotkeys/hotkeys';

type Hotkey = keyof typeof hotkeys;

export default function Shortcuts({ playerSession }: { playerSession?: boolean }) {
  const hotkeysToDisplay = playerSession ? playerSessionHotkeyDescriptions : hotkeyDescriptions;
  return (
    <>
      <p>Mod is Ctrl or Cmd on Mac.</p>
      <ul>
        {(Object.entries(hotkeysToDisplay) as [Hotkey, string][]).map(
          ([key, hotkeyDescription]) => {
            const hotkey = hotkeys[key];
            return (
              <li key={hotkey}>
                <b>{hotkey}</b> {hotkeyDescription}
              </li>
            );
          },
        )}
      </ul>
    </>
  );
}
