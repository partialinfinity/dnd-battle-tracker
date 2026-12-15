import {
  findByRole,
  getByRole,
  queryByText,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DungeonMasterAppWrapper from '../src/components/app/DungeonMasterAppWrapper';
import DmApp from './page-object-models/dmApp';

afterEach(() => {
  vi.restoreAllMocks();
});

// Renders the app and opens a panel from its footer button.
async function openPanel(button: 'Shortcuts' | 'About') {
  render(<DungeonMasterAppWrapper />);
  const user = userEvent.setup();
  const opener = await screen.findByRole('button', { name: button });
  await user.click(opener);
  const panel = await screen.findByRole('dialog');
  return { user, opener, panel };
}

// A device where only these media queries match.
const matchOnly = (query: string) =>
  vi.stubGlobal('matchMedia', (asked: string) => ({
    matches: asked === query,
    addEventListener() {},
    removeEventListener() {},
  }));

describe('The footer panels', () => {
  test('are closed by default', async () => {
    render(<DungeonMasterAppWrapper />);
    await screen.findByRole('button', { name: 'About' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('open as a dialog with focus inside', async () => {
    const { panel } = await openPanel('About');
    expect(panel).toHaveAccessibleName('About D&D Battle Tracker');
    expect(getByRole(panel, 'button', { name: 'Close' })).toHaveFocus();
  });

  test.each([
    [
      'the Close button',
      async (user: ReturnType<typeof userEvent.setup>) => {
        await user.click(screen.getByRole('button', { name: 'Close' }));
      },
    ],
    [
      'Escape',
      async (user: ReturnType<typeof userEvent.setup>) => {
        await user.keyboard('{Escape}');
      },
    ],
  ])('close with %s, returning focus to their button', async (_, close) => {
    const { user, opener } = await openPanel('About');
    await close(user);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(opener).toHaveFocus();
  });

  test('keep Tab inside', async () => {
    const { user, panel } = await openPanel('About');
    await user.tab({ shift: true });
    expect(panel).toContainElement(document.activeElement as HTMLElement);
    await user.tab();
    expect(getByRole(panel, 'button', { name: 'Close' })).toHaveFocus();
  });

  test('open from the battle menu, returning focus to it', async () => {
    const dmApp = new DmApp();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.selectMenuItem('Keyboard shortcuts');
    expect(await screen.findByRole('dialog')).toHaveAccessibleName('Keyboard shortcuts');
    await userEvent.setup().keyboard('{Escape}');
    await dmApp.battleMenu.assertButtonFocused();
  });
});

describe('Keyboard shortcuts', () => {
  test('are grouped, with Windows keys and no "mod"', async () => {
    const { panel } = await openPanel('Shortcuts');
    for (const name of ['Turns', 'Creatures', 'Menus']) {
      expect(getByRole(panel, 'heading', { name })).toBeInTheDocument();
    }
    expect(panel).toHaveTextContent('Next turnCtrlShift.');
    expect(panel).toHaveTextContent('Remove a note in the Notes listDelete or Backspace');
    expect(panel).not.toHaveTextContent(/mod/i);
  });

  test('show a Mac its own keys', async () => {
    vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const { panel } = await openPanel('Shortcuts');
    expect(panel).toHaveTextContent('Next turn⌘Command⇧Shift.');
    expect(panel).toHaveTextContent('Move to the battle menu⌥Option⇧ShiftL');
    expect(panel).not.toHaveTextContent(/Ctrl|Backspace/);
  });

  test('open on ?', async () => {
    render(<DungeonMasterAppWrapper />);
    await screen.findByRole('button', { name: 'About' });
    await userEvent.setup().keyboard('?');
    expect(await screen.findByRole('dialog')).toHaveAccessibleName('Keyboard shortcuts');
  });

  test('stay closed when ? is typed into a field', async () => {
    render(<DungeonMasterAppWrapper />);
    const user = userEvent.setup();
    const name = await screen.findByRole('combobox', {
      name: 'create creature form. Name (required)',
    });
    await user.type(name, '?');
    expect(name).toHaveValue('?');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('are not offered to a touch-only device', async () => {
    matchOnly('(pointer: coarse) and (not (any-pointer: fine))');
    const dmApp = new DmApp();
    expect(await screen.findByRole('button', { name: 'About' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Shortcuts' })).toBeNull();
    await dmApp.battleMenu.toggle();
    await dmApp.battleMenu.assertMenuItemNotVisible('Keyboard shortcuts');
    await dmApp.battleMenu.assertMenuItem('About D&D Battle Tracker');
  });
});

describe('The blurb', () => {
  test('sits under the title until a Creature is added', async () => {
    const dmApp = new DmApp();
    const blurb = /is an initiative and combat tracker tool/;
    expect(await screen.findByText(blurb)).toBeInTheDocument();
    await dmApp.createCreatureForm.addCreature('goblin');
    expect(screen.queryByText(blurb)).toBeNull();
  });
});

describe('About', () => {
  test('says who maintains the project, and that it is a fork', async () => {
    const { panel } = await openPanel('About');

    expect(panel).toHaveTextContent('This project is maintained by partialinfinity.');
    expect(panel).toHaveTextContent(
      'This project is a fork of the original D&D Battle Tracker by Paul Ladyman. Thank you, Paul!',
    );

    const links: [string, string][] = [
      ['Paul Ladyman', 'https://github.com/Paul-Ladyman'],
      ['the original D&D Battle Tracker', 'https://github.com/Paul-Ladyman/dnd-battle-tracker'],
      ['README', 'https://github.com/partialinfinity/dnd-battle-tracker#readme'],
      ['Releases', 'https://github.com/partialinfinity/dnd-battle-tracker/releases'],
      [
        'Report a bug or suggest a feature',
        'https://github.com/partialinfinity/dnd-battle-tracker/issues/new',
      ],
    ];
    links.forEach(([name, href]) => {
      expect(getByRole(panel, 'link', { name })).toHaveAttribute('href', href);
    });
  });

  test('credits the icons and their licences', async () => {
    const { panel } = await openPanel('About');

    expect(panel).toHaveTextContent('d20 by Delapouite and dragon head by Lorc');
    const links: [string, string][] = [
      ['Lucide', 'https://lucide.dev/'],
      ['ISC license', 'https://lucide.dev/license'],
      ['game-icons.net', 'https://game-icons.net/'],
      ['CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/'],
    ];
    links.forEach(([name, href]) => {
      expect(getByRole(panel, 'link', { name })).toHaveAttribute('href', href);
    });
  });

  test.each([
    ['not set', undefined],
    ['invalid', 'invalid'],
  ])('displays only version details if build time is %s', async (_, buildTime) => {
    if (buildTime) vi.stubGlobal('__BUILD_TIME__', buildTime);
    const { panel } = await openPanel('About');

    expect(panel).toHaveTextContent('Version test');
    expect(queryByText(panel, /built at/)).toBeNull();
  });

  test('displays full build details in UTC if build time is set', async () => {
    vi.stubGlobal('__BUILD_TIME__', 1657373230123);
    const { panel } = await openPanel('About');

    expect(panel).toHaveTextContent('Version test built at 2022-07-09, 13:27:10.123');
  });

  test('displays the release version and links its commit', async () => {
    vi.stubGlobal('__APP_VERSION__', '2026.12.14-2+a1b2c3d');
    vi.stubGlobal('__BUILD_TIME__', 1657373230123);
    const { panel } = await openPanel('About');

    const commit = await findByRole(panel, 'link', { name: 'a1b2c3d' });
    expect(commit).toHaveAttribute(
      'href',
      'https://github.com/partialinfinity/dnd-battle-tracker/commit/a1b2c3d',
    );
    expect(commit.parentElement).toHaveTextContent(
      'Version 2026.12.14-2 (a1b2c3d) built at 2022-07-09, 13:27:10.123.',
    );
  });
});
