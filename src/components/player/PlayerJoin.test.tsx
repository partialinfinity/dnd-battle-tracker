import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlayerAppWrapper from '../app/PlayerAppWrapper';
import { readShareLink } from '../../sharing/shareLink';
import { loadPlayerIdentity, saveDisplayName } from '../../sharing/playerIdentity';
import type { PlayerOptions } from '../../sharing/playerClient';

const { connectPlayer, sayHello } = vi.hoisted(() => ({
  connectPlayer: vi.fn(),
  sayHello: vi.fn(),
}));
vi.mock('../../sharing/playerClient', () => ({ connectPlayer }));

const BATTLE_ID = '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40';
const BATTLE_KEY = 'F4XodqcqClIBOd3s07y0XVI6b85mLWcdb5iFPF9oN6g';

const options = () => connectPlayer.mock.lastCall![0] as PlayerOptions;
const join = () =>
  render(
    <PlayerAppWrapper
      link={readShareLink(`http://localhost:3000/?battle=${BATTLE_ID}#key=${BATTLE_KEY}`)!}
    />,
  );

beforeEach(() => {
  connectPlayer.mockReset();
  connectPlayer.mockReturnValue({ retry: () => {}, close: () => {}, sayHello });
  sayHello.mockReset();
});

describe('Joining the battle', () => {
  it('asks for an optional name before the battle shows, then introduces the Player by it', async () => {
    const user = userEvent.setup();
    join();
    const dialog = screen.getByRole('dialog', { name: 'Join the battle' });
    expect(connectPlayer).not.toHaveBeenCalled();

    const name = within(dialog).getByRole('textbox', {
      name: 'Your name (optional): it helps the Dungeon Master pick you when they hand out Creatures',
    });
    expect(name).toHaveAttribute('maxLength', '40');
    await user.type(name, 'Alice');
    await user.click(within(dialog).getByRole('button', { name: 'Join' }));

    expect(screen.queryByRole('dialog', { name: 'Join the battle' })).toBeNull();
    expect(options().hello()).toEqual(expect.objectContaining({ displayName: 'Alice' }));
    expect(screen.getByRole('button', { name: /Alice/ })).toBeVisible();
  });

  it('refuses hidden characters in the name as they are typed or pasted', async () => {
    const user = userEvent.setup();
    join();
    const dialog = screen.getByRole('dialog', { name: 'Join the battle' });
    const name = within(dialog).getByRole('textbox');
    await user.type(name, 'Al\u200bi');
    await user.paste('\u202ece\u0007\t👩‍🚀');
    expect(name).toHaveValue('Alice👩‍🚀');
  });

  it('joins without a name', async () => {
    const user = userEvent.setup();
    join();
    await user.click(screen.getByRole('button', { name: 'Join without a name' }));
    expect(options().hello()).toEqual(expect.objectContaining({ displayName: '' }));
    expect(screen.getByRole('button', { name: /Unnamed Player/ })).toBeVisible();
  });

  it('asks only once for each Player identity on the device', () => {
    saveDisplayName(BATTLE_ID, 'Alice');
    join();
    expect(screen.queryByRole('dialog', { name: 'Join the battle' })).toBeNull();
    expect(options().hello()).toEqual({
      playerKey: loadPlayerIdentity(BATTLE_ID).playerKey,
      counter: 0,
      displayName: 'Alice',
    });
  });
});

describe("The Player's name pill", () => {
  beforeEach(() => {
    saveDisplayName(BATTLE_ID, 'Alice');
  });

  it('never opens by itself', () => {
    join();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renames the Player, and introduces them again', async () => {
    const user = userEvent.setup();
    join();
    await user.click(screen.getByRole('button', { name: /Alice/ }));
    const popover = screen.getByRole('dialog', { name: 'Your name' });
    const name = within(popover).getByRole('textbox');
    expect(name).toHaveValue('Alice');
    await user.clear(name);
    await user.type(name, 'Alicia{Enter}');

    expect(screen.queryByRole('dialog', { name: 'Your name' })).toBeNull();
    expect(screen.getByRole('button', { name: /Alicia/ })).toBeVisible();
    expect(sayHello).toHaveBeenCalled();
    expect(options().hello()).toEqual(expect.objectContaining({ displayName: 'Alicia' }));
    expect(loadPlayerIdentity(BATTLE_ID).displayName).toBe('Alicia');
  });

  it('closes on Escape without renaming', async () => {
    const user = userEvent.setup();
    join();
    await user.click(screen.getByRole('button', { name: /Alice/ }));
    await user.type(within(screen.getByRole('dialog')).getByRole('textbox'), 'xyz{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(sayHello).not.toHaveBeenCalled();
  });
});
