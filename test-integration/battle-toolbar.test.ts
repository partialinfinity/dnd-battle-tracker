import DmApp from './page-object-models/dmApp';

describe('Time Elapsed', () => {
  it('begins at time zero', async () => {
    const dmApp = new DmApp();
    await dmApp.battleToolbar.assertTimeElapsed('00:00');
  });

  it('does not increment the timer when the battle starts', async () => {
    const dmApp = new DmApp();
    await dmApp.battleToolbar.startBattle();
    await dmApp.battleToolbar.assertTimeElapsed('00:00');
  });

  it.each([
    ['00', '06', 1],
    ['00', '12', 2],
    ['00', '54', 9],
    ['01', '00', 10],
    ['01', '06', 11],
  ])(
    'increments the timer by %d minutes and %d seconds after %d rounds',
    async (minutes, seconds, rounds) => {
      const dmApp = new DmApp();
      await dmApp.createCreatureForm.addCreature('goblin', '1', null, '2');
      await dmApp.battleToolbar.startBattle();
      await dmApp.battleToolbar.advanceTurns(rounds * 2);
      await dmApp.battleToolbar.assertTimeElapsed(`${minutes}:${seconds}`);
    },
  );
});

describe('Turn - DM', () => {
  test('the current turn button is disabled if there are no creatures', async () => {
    const _ = new DmApp();
    await DmApp.assertCurrentTurn(false, '...');
  });

  test('the current turn button is disabled if the battle has not started', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin');
    await DmApp.assertCurrentTurn(false, '...');
  });

  test('the current turn button is enabled when the battle starts', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin', '1');
    await dmApp.battleToolbar.startBattle();
    await DmApp.assertCurrentTurn(true, 'goblin');
  });
});

describe('Selected Creatures', () => {
  it('keeps Round, Turn and Start in the battle toolbar while Creatures are selected', async () => {
    const dmApp = new DmApp();
    await dmApp.createCreatureForm.addCreature('goblin 1', '3');
    await dmApp.creatureToolbar.selectTool('goblin 1', 'Select');
    await dmApp.battleToolbar.assertStats();
    await dmApp.battleToolbar.assertStartMissing(0);
  });
});
