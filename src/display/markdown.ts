// The SRD's Markdown, as far as its spell text uses it: paragraphs, one to a
// line, and tables. Read into plain data for React to render: never HTML.

export type MarkdownBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'table'; header: string[]; rows: string[][] };

const isTableLine = (line: string) => line.startsWith('|');
/** The line under a table's header: `|---|:---:|`. */
const isRule = (line: string) => /^\|?(\s*:?-+:?\s*\|)+\s*:?-*:?\s*$/.test(line);

function cells(line: string): string[] {
  return line
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

/** Text in blocks: each line its own paragraph, and each run of `|` lines a table. */
export function markdownBlocks(text: string): MarkdownBlock[] {
  const lines = text.split('\n').map((line) => line.trim());
  const blocks: MarkdownBlock[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line) continue;
    if (!isTableLine(line)) {
      blocks.push({ kind: 'paragraph', text: line });
      continue;
    }
    const table: string[] = [];
    while (i < lines.length && isTableLine(lines[i])) table.push(lines[i++]);
    i -= 1;
    const [header, ...rest] = table;
    blocks.push({
      kind: 'table',
      header: cells(header),
      rows: rest.filter((row) => !isRule(row)).map(cells),
    });
  }
  return blocks;
}
