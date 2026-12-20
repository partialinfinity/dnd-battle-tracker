// The MIT license asks that its notice ship with every copy of the app. The
// build (vite.config.mts) puts LICENSE, word for word, at the top of the hosted
// app's JS and of every HTML page, the Offline Download included, so a fork's
// own copyright line ships too.

/** The license text as a leading comment: `/*! … *\/` for JS (minifiers keep it), `<!-- … -->` for HTML. */
export function licenseComment(text: string, kind: 'js' | 'html'): string {
  const body = text.replace(/\r\n/g, '\n').replace(/\n$/, '');
  if (kind === 'js') return `/*!\n${body.replaceAll('*/', '* /')}\n*/\n`;
  return `<!--\n${body.replaceAll('-->', '-- >')}\n-->\n`;
}
