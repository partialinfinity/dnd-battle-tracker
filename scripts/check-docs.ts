// Checks that keep the README and its linked docs current (CLAUDE.md, "Docs").
//
// Run by the Checks workflow with Node's type stripping:
//   node scripts/check-docs.ts links   every relative link, image and anchor in
//                                      README.md and docs/ resolves
//   node scripts/check-docs.ts names   every vars and secrets name the workflows
//                                      use is named in docs/self-hosting.md
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path/posix';
import { pathToFileURL } from 'node:url';

/** The files the checker can see, by repository-relative path. */
export interface Repository {
  exists(file: string): boolean;
  read(file: string): string;
}

// [text](target) and ![alt](target), with an optional "title"; and the
// href, src and srcset attributes of HTML such as <picture>.
const MARKDOWN_LINK = /!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
const HTML_LINK = /\b(?:href|src|srcset)="([^"]+)"/g;

// Fenced code blocks, and inline code: their links are examples.
const stripFences = (markdown: string) =>
  markdown.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, '');
const stripCode = (markdown: string) => stripFences(markdown).replace(/`[^`\n]*`/g, '');

/** Every link target in a Markdown file, outside code. */
function linkTargets(markdown: string): string[] {
  const text = stripCode(markdown);
  return [
    ...[...text.matchAll(MARKDOWN_LINK)].map(([, target]) => target),
    // A srcset may list several images, each with a size: the URL comes first.
    ...[...text.matchAll(HTML_LINK)].flatMap(([, value]) =>
      value.split(',').map((candidate) => candidate.trim().split(/\s+/)[0]),
    ),
  ];
}

// A heading's anchor as GitHub makes it: lower case, punctuation dropped,
// spaces as hyphens.
const slug = (heading: string) =>
  heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s/g, '-');

/** The anchors a Markdown file offers: its headings (repeats numbered -1, -2…) and HTML ids. */
function anchors(markdown: string): Set<string> {
  const text = stripFences(markdown);
  const found = new Set<string>();
  const seen = new Map<string, number>();
  for (const [, heading] of text.matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const base = slug(heading);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    found.add(count ? `${base}-${count}` : base);
  }
  for (const [, id] of text.matchAll(/\b(?:id|name)="([^"]+)"/g)) found.add(id.toLowerCase());
  return found;
}

/** The relative links in a Markdown file that don't resolve. */
export function brokenLinks(file: string, repo: Repository): string[] {
  const broken: string[] = [];
  for (const target of linkTargets(repo.read(file))) {
    // An address with a scheme (https:, mailto:) is external.
    if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
    const [linkPath, anchor] = target.split('#');
    const resolved = linkPath
      ? path.normalize(path.join(path.dirname(file), decodeURI(linkPath)))
      : file;
    // Above the repository's root is a GitHub page, such as ../../releases.
    if (resolved.startsWith('..')) continue;
    if (!repo.exists(resolved)) {
      broken.push(target);
    } else if (anchor && resolved.endsWith('.md')) {
      if (!anchors(repo.read(resolved)).has(decodeURI(anchor).toLowerCase())) broken.push(target);
    }
  }
  return broken;
}

// GitHub's own token needs no setting up.
const BUILT_IN = new Set(['GITHUB_TOKEN']);

/** The vars and secrets names used in the workflows that the guide never mentions, each once. */
export function missingNames(workflows: string[], guide: string): string[] {
  const used = new Set(
    workflows.flatMap((workflow) =>
      [...workflow.matchAll(/\b(?:vars|secrets)\.([A-Za-z_][A-Za-z0-9_]*)/g)].map(
        ([, name]) => name,
      ),
    ),
  );
  const mentioned = (name: string) =>
    new RegExp(`(?<![A-Za-z0-9_])${name}(?![A-Za-z0-9_])`).test(guide);
  return [...used].filter((name) => !BUILT_IN.has(name) && !mentioned(name)).sort();
}

const filesIn = (dir: string, ...extensions: string[]): string[] =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .map((file) => path.join(dir, file.replaceAll('\\', '/')))
    .filter((file) => extensions.some((extension) => file.endsWith(extension)));

function main(command: string | undefined): string[] {
  if (command === 'links') {
    const repo: Repository = { exists: existsSync, read: (file) => readFileSync(file, 'utf8') };
    return ['README.md', ...filesIn('docs', '.md')].flatMap((file) =>
      brokenLinks(file, repo).map((target) => `${file}: broken link ${target}`),
    );
  }
  if (command === 'names') {
    const workflows = filesIn('.github/workflows', '.yml', '.yaml').map((file) =>
      readFileSync(file, 'utf8'),
    );
    return missingNames(workflows, readFileSync('docs/self-hosting.md', 'utf8')).map(
      (name) => `docs/self-hosting.md doesn't name ${name}, which the workflows use`,
    );
  }
  throw new Error(`Unknown command: ${command} (expected links or names)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = main(process.argv[2]);
  for (const problem of problems) console.error(problem);
  if (problems.length) process.exit(1);
  console.log('OK');
}
