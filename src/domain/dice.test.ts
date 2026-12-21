import roll from './dice';

beforeEach(() => {
  vi.spyOn(globalThis.Math, 'random').mockReturnValue(0.999999);
});

afterEach(() => {
  vi.spyOn(globalThis.Math, 'random').mockRestore();
});

describe('roll result', () => {
  test.each([
    [20, 20],
    ['20', 20],
    [0, 0],
    [-1, -1],
  ])(
    'returns the result of a roll described by an integer of %p',
    (integer: number | string, total: number) => {
      const { result } = roll(integer);
      expect(result).toBe(total);
    },
  );

  test.each([
    ['d100', 100],
    ['1d100', 100],
    ['d20', 20],
    ['1d20', 20],
    ['d12', 12],
    ['1d12', 12],
    ['d10', 10],
    ['1d10', 10],
    ['d8', 8],
    ['1d8', 8],
    ['d6', 6],
    ['1d6', 6],
    ['d4', 4],
    ['1d4', 4],
  ])(
    'returns the result of a single dice roll described by %p when Math.random returns close to 1',
    (notation: string, total: number) => {
      const { result } = roll(notation);
      expect(result).toBe(total);
    },
  );

  test.each([
    ['d100', 51],
    ['d20', 11],
    ['d12', 7],
    ['d10', 6],
    ['d8', 5],
    ['d6', 4],
    ['d4', 3],
  ])(
    'returns the result of a single dice roll described by %p when Math.random returns 0.5',
    (notation: string, total: number) => {
      vi.spyOn(globalThis.Math, 'random').mockReturnValue(0.5);
      const { result } = roll(notation);
      expect(result).toBe(total);
    },
  );

  test.each([
    ['d100', 1],
    ['d20', 1],
    ['d12', 1],
    ['d10', 1],
    ['d8', 1],
    ['d6', 1],
    ['d4', 1],
  ])(
    'returns the result of a single dice roll described by %p when Math.random returns 0',
    (notation: string, total: number) => {
      vi.spyOn(globalThis.Math, 'random').mockReturnValue(0);
      const { result } = roll(notation);
      expect(result).toBe(total);
    },
  );

  test.each([
    [0.01, 1],
    [0.1, 1],
    [0.2, 2],
    [0.3, 2],
    [0.35, 3],
    [0.4, 3],
    [0.45, 3],
    [0.5, 4],
    [0.6, 4],
    [0.7, 5],
    [0.8, 5],
    [0.9, 6],
    [0.99, 6],
  ])(
    'returns an approximately uniform distribution of integer results for dice rolls - Math.random returns %p',
    (random: number, total: number) => {
      vi.spyOn(globalThis.Math, 'random').mockReturnValue(random);
      const { result } = roll('d6');
      expect(result).toBe(total);
    },
  );

  test.each([
    ['D20', 20],
    ['1D20', 20],
  ])('allows capital D to be used in the notation', (notation: string, total: number) => {
    const { result } = roll(notation);
    expect(result).toBe(total);
  });

  test('returns the sum of one integer plus another', () => {
    const { result } = roll('2+2');
    expect(result).toBe(4);
  });

  test('returns the sum of one integer minus another', () => {
    const { result } = roll('2-2');
    expect(result).toBe(0);
  });

  test('allows negative results', () => {
    const { result } = roll('0-1');
    expect(result).toBe(-1);
  });

  test('returns the sum of a dice roll plus an integer', () => {
    const { result } = roll('d20+2');
    expect(result).toBe(22);
  });

  test('returns the sum of a dice roll minus an integer', () => {
    const { result } = roll('d20-2');
    expect(result).toBe(18);
  });

  test('returns the sum of multiple dice rolls of the same type', () => {
    const { result } = roll('2d20');
    expect(result).toBe(40);
  });

  test('returns the sum of multiple dice rolls of different types', () => {
    const { result } = roll('d20+d6');
    expect(result).toBe(26);
  });

  test('returns the sum of multiple dice rolls of different types with multipliers', () => {
    const { result } = roll('2d20+2d6');
    expect(result).toBe(52);
  });

  test('returns the sum of one dice roll minus another', () => {
    const { result } = roll('d20-d6');
    expect(result).toBe(14);
  });

  test('returns the sum of one multiplied dice roll minus another', () => {
    const { result } = roll('2d20-2d6');
    expect(result).toBe(28);
  });

  test('returns the sum of a complex dice notation', () => {
    const { result } = roll('2d20 - 3 + d6 + 1');
    expect(result).toBe(44);
  });

  test('allows white space in dice notation', () => {
    const { result } = roll('d20 + d6');
    expect(result).toBe(26);
  });

  test('returns null if the dice notation was an empty string', () => {
    const { result } = roll('');
    expect(result).toBeNull();
  });

  test('returns null if the dice notation was undefined', () => {
    const { result } = roll(undefined);
    expect(result).toBeNull();
  });

  test('returns an error object if the dice notation was invalid', () => {
    const { result } = roll('invalid');
    expect((result as Error).message).toBe('invalid dice notation: invalid');
  });

  test('returns an error object if a + is not followed by a valid character', () => {
    const { result } = roll('+');
    expect((result as Error).message).toBe('invalid dice notation: +');
  });

  test('returns an error object if a - is not followed by a valid character', () => {
    const { result } = roll('-');
    expect((result as Error).message).toBe('invalid dice notation: -');
  });

  test('returns an error object if a d is not followed by a valid character', () => {
    const { result } = roll('d');
    expect((result as Error).message).toBe('invalid dice notation: d');
  });

  test('returns an error object if the dice notation was too long', () => {
    const notation = `
      d100+d100+d100+d100+d100+d100+d100+d100+d100+d100+
      d100+d100+d100+d100+d100+d100+d100+d100+d100+d100+
      d100+d100+d100+d100+d100+d100+d100+d100+d100+d100+
      d100+d100+d100+d100+d100+d100+d100+d100+d100+d100+
      d100+d100+d100+d100+d100+d100+d100+d100+d100+d100+
      d100+d100+d100+d100+d100+d100+d100+d100+d100+d100+
      d100+d100+d100+d100+d100+d100+d100+d100+d100+d100+
      d100+d100+d100+d100+d100+d100+d100+d100+d100+d100+
      d100+d100+d100+d100+d100+d100+d100+d100+d100+d100+
      d100+d100+d100+d100+d100+d100+d100+d100+d100+d100+d100
    `.replace(/\s/g, '');
    const { result } = roll(notation);
    expect((result as Error).message).toContain('invalid dice notation');
  });

  test('returns an error object if the multiplier for a single dice is greater than 500', () => {
    const { result } = roll('501d6');
    expect((result as Error).message).toBe('invalid dice notation: 501d6');
  });

  test('returns an error object if the multipliers for multiple dice add to greater than 500', () => {
    const { result } = roll('500d6 + 1d20');
    expect((result as Error).message).toBe('invalid dice notation: 500d6 + 1d20');
  });

  // A pattern that backtracks exponentially would hang the test run here.
  test('rejects a long near-miss notation without hanging', () => {
    const { result } = roll(`d${'00d'.repeat(40)}!`);
    expect((result as Error).message).toContain('invalid dice notation');
  });
});

describe('roll terms', () => {
  test('returns an integer term for a roll described by an integer', () => {
    const { terms } = roll(1);
    expect(terms).toEqual([
      {
        type: 'integer',
        term: '1',
      },
    ]);
  });

  test('returns a dice term for a roll described by an single dice', () => {
    const { terms } = roll('1d20');
    expect(terms).toEqual([
      {
        type: 'dice',
        term: '1d20',
        rolls: ['20'],
      },
    ]);
  });

  test('returns the terms of a dice roll plus an integer', () => {
    const { terms } = roll('d20+2');
    expect(terms).toEqual([
      {
        type: 'dice',
        term: 'd20',
        rolls: ['20'],
      },
      {
        type: 'operator',
        term: '+',
      },
      {
        type: 'integer',
        term: '2',
      },
    ]);
  });

  test('returns the terms of a dice roll minus an integer', () => {
    const { terms } = roll('d20-2');
    expect(terms).toEqual([
      {
        type: 'dice',
        term: 'd20',
        rolls: ['20'],
      },
      {
        type: 'operator',
        term: '-',
      },
      {
        type: 'integer',
        term: '2',
      },
    ]);
  });

  test('returns the terms of multiple dice rolls of the same type', () => {
    const { terms } = roll('2d20');
    expect(terms).toEqual([
      {
        type: 'dice',
        term: '2d20',
        rolls: ['20', '20'],
      },
    ]);
  });

  test('returns the terms of multiple dice rolls of different types', () => {
    const { terms } = roll('d20+d6');
    expect(terms).toEqual([
      {
        type: 'dice',
        term: 'd20',
        rolls: ['20'],
      },
      {
        type: 'operator',
        term: '+',
      },
      {
        type: 'dice',
        term: 'd6',
        rolls: ['6'],
      },
    ]);
  });

  test('returns the terms of multiple dice rolls of different types with multipliers', () => {
    const { terms } = roll('2d20+2d6');
    expect(terms).toEqual([
      {
        type: 'dice',
        term: '2d20',
        rolls: ['20', '20'],
      },
      {
        type: 'operator',
        term: '+',
      },
      {
        type: 'dice',
        term: '2d6',
        rolls: ['6', '6'],
      },
    ]);
  });

  test('returns the terms of one dice roll minus another', () => {
    const { terms } = roll('d20-d6');
    expect(terms).toEqual([
      {
        type: 'dice',
        term: 'd20',
        rolls: ['20'],
      },
      {
        type: 'operator',
        term: '-',
      },
      {
        type: 'dice',
        term: 'd6',
        rolls: ['6'],
      },
    ]);
  });

  test('returns the terms of one multiplied dice roll minus another', () => {
    const { terms } = roll('2d20-2d6');
    expect(terms).toEqual([
      {
        type: 'dice',
        term: '2d20',
        rolls: ['20', '20'],
      },
      {
        type: 'operator',
        term: '-',
      },
      {
        type: 'dice',
        term: '2d6',
        rolls: ['6', '6'],
      },
    ]);
  });

  test('returns the terms of a complex dice notation', () => {
    const { terms } = roll('2d20 - 3 + d6 + 1');
    expect(terms).toEqual([
      {
        type: 'dice',
        term: '2d20',
        rolls: ['20', '20'],
      },
      {
        type: 'operator',
        term: '-',
      },
      {
        type: 'integer',
        term: '3',
      },
      {
        type: 'operator',
        term: '+',
      },
      {
        type: 'dice',
        term: 'd6',
        rolls: ['6'],
      },
      {
        type: 'operator',
        term: '+',
      },
      {
        type: 'integer',
        term: '1',
      },
    ]);
  });
});

describe('rolling without eval', () => {
  // Math.random is fixed close to 1, so every die rolls its highest.
  test.each([
    ['1d20+2+1d6+2d4', 36],
    ['d20', 20],
    ['d100', 100],
    ['8d6', 48],
    ['2d6+1d8+3', 23],
    ['1d4-1', 3],
    ['10-2d6', -2],
    ['-1', -1],
    ['2d20 - 3 + d6 + 1', 44],
    ['1D20 + 2', 22],
    ['010+1', 11],
    ['1d020', 20],
    ['d1000', 1000],
  ])('rolls %p to %p', (notation, total) => {
    expect(roll(notation).result).toBe(total);
  });

  test.each([
    '0d6',
    '00d6',
    'd0',
    '1d0',
    'd1001',
    '1d20+',
    '++1',
    '1d',
    '2d6*2',
    '2d20kh1',
    'd%',
    '1d6d6',
  ])('refuses %p', (notation) => {
    expect(roll(notation).result).toBeInstanceOf(Error);
  });

  test('reads a leading zero as decimal', () => {
    vi.spyOn(globalThis.Math, 'random').mockReturnValue(0);
    expect(roll('1d020+010')).toMatchObject({ result: 11, terms: [{ rolls: ['1'] }, {}, {}] });
  });
});
