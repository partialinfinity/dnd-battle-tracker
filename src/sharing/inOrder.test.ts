import { inOrder } from './inOrder';

const after = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('In order', () => {
  it('runs each step after the one before has finished, however long it takes', async () => {
    const queue = inOrder();
    const done: string[] = [];
    queue(async () => {
      await after(20);
      done.push('slow');
    });
    await queue(async () => {
      done.push('quick');
    });
    expect(done).toEqual(['slow', 'quick']);
  });

  it('drops a step that fails, not the ones after it', async () => {
    const queue = inOrder();
    const done: string[] = [];
    queue(async () => {
      throw new Error('Could not seal');
    });
    await queue(async () => {
      done.push('next');
    });
    expect(done).toEqual(['next']);
  });

  it('keeps each queue to itself', async () => {
    const [one, two] = [inOrder(), inOrder()];
    const done: string[] = [];
    one(() =>
      after(20)
        .then(() => done.push('one'))
        .then(() => {}),
    );
    await two(async () => {
      done.push('two');
    });
    expect(done).toEqual(['two']);
  });
});
