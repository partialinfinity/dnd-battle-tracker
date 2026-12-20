import { lintable } from './pre-commit';

describe('lintable', () => {
  it('keeps the scripts ESLint checks', () => {
    expect(
      lintable(['src/a.ts', 'src/b.tsx', 'scripts/c.mjs', 'd.cjs', 'e.js', 'vite.config.mts']),
    ).toEqual(['src/a.ts', 'src/b.tsx', 'scripts/c.mjs', 'd.cjs', 'e.js', 'vite.config.mts']);
  });

  it('leaves docs, styles and images to Prettier alone', () => {
    expect(lintable(['README.md', 'src/styles/a.css', 'test/x.png', 'package.json'])).toEqual([]);
  });
});
