import { licenseComment } from './license';

const license = `MIT License

Copyright (c) 2018 Paul Ladyman
Copyright (c) 2026 Someone Else

Permission is hereby granted...
`;

describe('licenseComment', () => {
  test('wraps the license, word for word, in a JS comment that minifiers keep', () => {
    expect(licenseComment(license, 'js')).toBe(
      `/*!
MIT License

Copyright (c) 2018 Paul Ladyman
Copyright (c) 2026 Someone Else

Permission is hereby granted...
*/
`,
    );
  });

  test('wraps the license, word for word, in an HTML comment', () => {
    expect(licenseComment(license, 'html')).toBe(
      `<!--
MIT License

Copyright (c) 2018 Paul Ladyman
Copyright (c) 2026 Someone Else

Permission is hereby granted...
-->
`,
    );
  });

  test("can't be ended early by the text it wraps", () => {
    expect(licenseComment('a */ b', 'js')).toBe('/*!\na * / b\n*/\n');
    expect(licenseComment('a --> b', 'html')).toBe('<!--\na -- > b\n-->\n');
  });
});
