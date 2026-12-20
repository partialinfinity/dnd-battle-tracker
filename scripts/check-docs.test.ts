import { brokenLinks, missingNames, type Repository } from './check-docs';

// A repository of a few files, as the checker sees it.
function repository(files: Record<string, string>): Repository {
  return {
    exists: (file) => file in files || Object.keys(files).some((f) => f.startsWith(`${file}/`)),
    read: (file) => files[file] ?? '',
  };
}

describe('brokenLinks', () => {
  test('finds a relative link to a file that does not exist', () => {
    const repo = repository({
      'README.md': 'See [the guide](docs/guide.md) and [the license](LICENSE).',
      LICENSE: 'MIT',
    });
    expect(brokenLinks('README.md', repo)).toEqual(['docs/guide.md']);
  });

  test('leaves external addresses and GitHub pages outside the repository alone', () => {
    const repo = repository({
      'docs/guide.md': [
        '[web](https://example.com/nowhere) [mail](mailto:a@example.com)',
        '[issues](../../../issues/new)',
      ].join('\n'),
      'README.md': '[releases](../../releases)',
    });
    expect(brokenLinks('docs/guide.md', repo)).toEqual([]);
    expect(brokenLinks('README.md', repo)).toEqual([]);
  });

  test("checks a <picture>'s sources and its image", () => {
    const repo = repository({
      'README.md': `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="shots/hero-dark.png">
  <img alt="The hero" src="shots/hero-light.png">
</picture>`,
      'shots/hero-light.png': '',
    });
    expect(brokenLinks('README.md', repo)).toEqual(['shots/hero-dark.png']);
  });

  test("finds an anchor that matches no heading, in this file or another's", () => {
    const repo = repository({
      'README.md': [
        '## Run your own',
        '',
        '[here](#run-your-own) [gone](#getting-started)',
        '[ships](docs/architecture.md#how-it-ships) [nope](docs/architecture.md#deploying)',
      ].join('\n'),
      'docs/architecture.md': '# How the Battle Tracker works\n\n## How it ships\n',
    });
    expect(brokenLinks('README.md', repo)).toEqual([
      '#getting-started',
      'docs/architecture.md#deploying',
    ]);
  });

  test('makes anchors from headings as GitHub does', () => {
    const repo = repository({
      'README.md': [
        "## Players' messages",
        '## And also…',
        '## Notes',
        '## Notes',
        '',
        '[a](#players-messages) [b](#and-also) [c](#notes) [d](#notes-1) [e](#Notes)',
      ].join('\n'),
    });
    expect(brokenLinks('README.md', repo)).toEqual([]);
  });

  test('ignores links in code', () => {
    const repo = repository({
      'README.md': ['```md', '[example](missing.md)', '```', 'Write `[x](nope.md)`.'].join('\n'),
    });
    expect(brokenLinks('README.md', repo)).toEqual([]);
  });
});

describe('missingNames', () => {
  const workflow = `
jobs:
  deploy:
    env:
      CLOUDFLARE_API_TOKEN: \${{ secrets.CLOUDFLARE_API_TOKEN }}
      CLOUDFLARE_ACCOUNT_ID: \${{ vars.CLOUDFLARE_ACCOUNT_ID }}
      GH_TOKEN: \${{ github.token }}
      TOKEN: \${{ secrets.GITHUB_TOKEN }}
    url: https://x.\${{ vars.CLOUDFLARE_WORKERS_SUBDOMAIN }}.workers.dev
`;

  test('lists each vars and secrets name the guide never mentions, once', () => {
    const guide = 'Add the `CLOUDFLARE_API_TOKEN` secret.';
    expect(missingNames([workflow, workflow], guide)).toEqual([
      'CLOUDFLARE_ACCOUNT_ID',
      'CLOUDFLARE_WORKERS_SUBDOMAIN',
    ]);
  });

  test("counts GitHub's own token and contexts as nothing to explain", () => {
    const guide = 'CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_WORKERS_SUBDOMAIN';
    expect(missingNames([workflow], guide)).toEqual([]);
  });

  test('matches whole names only', () => {
    expect(missingNames(['${{ vars.NAME }}'], 'MAINTAINER_NAME')).toEqual(['NAME']);
  });
});
