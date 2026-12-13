import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlayerApp from '../app/PlayerApp';

const BATTLE_ID = '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40';
const BATTLE_KEY = 'F4XodqcqClIBOd3s07y0XVI6b85mLWcdb5iFPF9oN6g';
const LINK = `/?battle=${BATTLE_ID}#key=${BATTLE_KEY}`;

describe("A Player's toolbar", () => {
  beforeEach(() => window.history.pushState({}, '', LINK));
  afterEach(() => window.history.pushState({}, '', '/'));

  const live = () =>
    render(<PlayerApp battleId={BATTLE_ID} status="live" battle={null} onRetry={null} />);

  it('names the Player Session by the short Battle ID', () => {
    live();
    expect(screen.getByRole('heading')).toHaveTextContent('Player Session 6J1N-FPRM-G2BH');
  });

  it('copies the whole link, Battle Key and all, without showing the key', async () => {
    const user = userEvent.setup();
    live();
    expect(screen.getByRole('banner')).not.toHaveTextContent(BATTLE_KEY);
    await user.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(screen.getByRole('button', { name: 'Link copied' })).toBeVisible();
    expect(await window.navigator.clipboard.readText()).toBe(`http://localhost:3000${LINK}`);
  });

  it('has no Copy link without a Battle to link to', () => {
    render(<PlayerApp battleId={null} status="outdated" battle={null} onRetry={null} />);
    expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'This link is out of date. Ask your Dungeon Master for a new one.',
    );
  });
});
