import { Fragment } from 'react';
import { Menu, Swords, Users } from 'lucide-react';
import { iconProps } from '../../glyphs/iconProps';
import {
  shortcutGroups,
  playerSessionShortcutGroups,
  type ShortcutGroup,
} from '../../../hotkeys/hotkeys';
import { keyCaps, type KeyCap } from '../../../hotkeys/keyCaps';

const groupIcons: Record<ShortcutGroup['name'], typeof Menu> = {
  Turns: Swords,
  Creatures: Users,
  Menus: Menu,
};

/** One hotkey's keycaps. */
function Keys({ caps }: { caps: KeyCap[] }) {
  return (
    <span className="shortcut--combo">
      {caps.map(({ cap, name }) => (
        <kbd key={cap}>
          {name ? (
            <>
              <span aria-hidden="true">{cap}</span>
              <span className="visually-hidden">{name}</span>
            </>
          ) : (
            cap
          )}
        </kbd>
      ))}
    </span>
  );
}

export default function Shortcuts({ playerSession }: { playerSession?: boolean }) {
  const groups = playerSession ? playerSessionShortcutGroups : shortcutGroups;
  return groups.map(({ name, rows }) => {
    const Icon = groupIcons[name];
    return (
      <section key={name} className="shortcuts">
        <h3 className="shortcuts--heading">
          <Icon {...iconProps} size={18} />
          {name}
        </h3>
        <ul className="shortcuts--list">
          {rows.map(({ keys, description }) => {
            // Two hotkeys can look the same here: a Mac's Delete.
            const combos = new Map(
              keys.map((hotkey) => {
                const caps = keyCaps(hotkey);
                return [caps.map(({ cap }) => cap).join(' '), caps];
              }),
            );
            return (
              <li key={description} className="shortcut">
                <span>{description}</span>
                <span className="shortcut--keys">
                  {[...combos].map(([text, caps], i) => (
                    <Fragment key={text}>
                      {i > 0 && ' or '}
                      <Keys caps={caps} />
                    </Fragment>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    );
  });
}
