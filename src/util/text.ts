// Control and format characters, which show nothing or reorder the text
// around them: all but a line break, a tab, and the joiner that emoji use.
const HIDDEN_CHARACTER = /(?![\n\r\t\u200d])[\p{Cc}\p{Cf}]/u;

// The same, plus line breaks and tabs, which have no place on one line.
const HIDDEN_IN_A_LINE = /(?!\u200d)[\p{Cc}\p{Cf}]/u;

/** Whether text holds a character that shows nothing or reorders the text around it. */
export const hasHiddenCharacter = (text: string) => HIDDEN_CHARACTER.test(text);

/** The same, for one line of text, such as a name: a line break or tab counts as hidden too. */
export const hasHiddenCharacterInLine = (text: string) => HIDDEN_IN_A_LINE.test(text);

/** One line of text with every such character taken out, as a name field takes it. */
export const withoutHiddenCharactersInLine = (text: string) =>
  text.replace(new RegExp(HIDDEN_IN_A_LINE.source, 'gu'), '');

/** Text as a form would take it: trimmed, not blank, and not too long. Null otherwise. */
export function textWithin(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
}
