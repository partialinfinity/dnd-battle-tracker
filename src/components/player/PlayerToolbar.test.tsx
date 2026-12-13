import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlayerApp from '../app/PlayerApp';
import PlayerAppWrapper from '../app/PlayerAppWrapper';
import { readShareLink } from '../../sharing/shareLink';
import { saveDisplayName } from '../../sharing/playerIdentity';

vi.mock('../../sharing/playerClient', () => ({
  connectPlayer: () => ({ retry: () => {}, close: () => {} }),
}));

const BATTLE_ID = '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40';
const BATTLE_KEY = 'F4XodqcqClIBOd3s07y0XVI6b85mLWcdb5iFPF9oN6g';
const LINK = `http://localhost:3000/?battle=${BATTLE_ID}#key=${BATTLE_KEY}`;
// The same link as a Player might have it: lower case, hyphens, a stray parameter.
const TYPED = `/?battle=${BATTLE_ID.toLowerCase()
  .match(/.{1,4}/g)!
  .join('-')}&utm=chat#key=${BATTLE_KEY}`;

describe("A Player's toolbar", () => {
  beforeEach(() => {
    window.history.pushState({}, '', TYPED);
    saveDisplayName(BATTLE_ID, 'Alice');
  });
  afterEach(() => window.history.pushState({}, '', '/'));

  const join = () => render(<PlayerAppWrapper link={readShareLink(window.location.href)!} />);

  it('names the Player Session by the short Battle ID', () => {
    join();
    expect(screen.getByRole('heading')).toHaveTextContent('Player Session 6J1N-FPRM-G2BH');
  });

  it('copies the whole link, written as the Dungeon Master gave it, without showing the key', async () => {
    const user = userEvent.setup();
    join();
    expect(screen.getByRole('banner')).not.toHaveTextContent(BATTLE_KEY);
    await user.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(screen.getByRole('button', { name: 'Link copied' })).toBeVisible();
    expect(await window.navigator.clipboard.readText()).toBe(LINK);
  });

  it('has no Copy link without a Battle to link to', () => {
    render(<PlayerApp battleId={null} status="outdated" battle={null} onRetry={null} />);
    expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'This link is out of date. Ask your Dungeon Master for a new one.',
    );
  });
});
