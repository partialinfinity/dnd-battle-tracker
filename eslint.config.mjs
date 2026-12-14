import js from '@eslint/js';
import { fixupPluginRules } from '@eslint/compat';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import { flatConfigs as importX, createNodeResolver } from 'eslint-plugin-import-x';
import vitest from '@vitest/eslint-plugin';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// eslint-plugin-react and jsx-a11y don't declare ESLint 10 support yet: they're
// installed through package.json `overrides` and wrapped for the flat-config API.
const reactPlugin = { ...react, rules: fixupPluginRules(react).rules };
const jsxA11yPlugin = { ...jsxA11y, rules: fixupPluginRules(jsxA11y).rules };

// _-prefixed names are deliberately unused; so are rest siblings.
const unusedVarsOptions = {
  argsIgnorePattern: '^_',
  varsIgnorePattern: '^_',
  caughtErrors: 'all',
  caughtErrorsIgnorePattern: '^_',
  ignoreRestSiblings: true,
};

export default [
  {
    ignores: [
      'dist/',
      'dist-offline/',
      'public/sw.js',
      'playwright-report/',
      'test-results/',
      '.wrangler/',
    ],
  },
  {
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
    },
  },
  js.configs.recommended,
  {
    ...react.configs.flat.recommended,
    plugins: { react: reactPlugin },
  },
  {
    ...react.configs.flat['jsx-runtime'],
    plugins: { react: reactPlugin },
  },
  reactHooks.configs.flat.recommended,
  {
    ...jsxA11y.flatConfigs.recommended,
    plugins: { 'jsx-a11y': jsxA11yPlugin },
  },
  importX.recommended,
  importX.react,
  {
    // Flat config lints only .js, .mjs and .cjs unless told otherwise.
    files: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        // Compile-time constants: vite.config.mts `define`.
        __APP_VERSION__: 'readonly',
        __BUILD_TIME__: 'readonly',
        __SHARING__: 'readonly',
        __OFFLINE__: 'readonly',
        __HOSTED_URL__: 'readonly',
      },
    },
    settings: {
      react: { version: 'detect' },
      'import-x/resolver-next': [
        createNodeResolver({ extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'] }),
      ],
    },
    rules: {
      'react/prop-types': 'off',
      'no-unused-vars': ['error', unusedVarsOptions],
      'no-eval': ['error', { allowIndirect: true }],
    },
  },
  {
    // package.json's version is a placeholder: the app's version is
    // __APP_VERSION__, worked out by scripts/version.ts.
    files: ['src/**', 'test/**', 'test-integration/**', 'worker/**', 'scripts/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/package.json'],
              message: 'The version is __APP_VERSION__ (src/version.ts), not package.json.',
            },
          ],
        },
      ],
    },
  },
  {
    // Vitest globals for tests and their helpers (page objects, msw, setup).
    files: ['**/*.test.{js,jsx,ts,tsx}', 'test-integration/**', 'vitest.setup.ts'],
    languageOptions: {
      globals: vitest.environments.env.globals,
    },
  },
  {
    files: ['**/*.test.{js,jsx,ts,tsx}'],
    plugins: { vitest },
    rules: {
      ...vitest.configs.recommended.rules,
      // Most assertions live in page-object methods named assert*.
      'vitest/expect-expect': [
        'error',
        { assertFunctionNames: ['expect', '*.assert*', '**.assert*'] },
      ],
    },
  },
  {
    // Playwright specs and their fixture, run by Node.
    files: ['test/**/*.ts'],
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      // Playwright fixtures call use(), which isn't React's hook.
      'react-hooks/rules-of-hooks': 'off',
    },
  },
  // typescript-eslint parses TS with the TypeScript 6 API (the `typescript`
  // package is @typescript/typescript6); type-checking is TypeScript 7's job.
  ...tseslint.configs.recommended.map((config) => ({
    ...config,
    files: ['**/*.{ts,tsx,mts}'],
  })),
  {
    files: ['**/*.{ts,tsx,mts}'],
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': ['error', unusedVarsOptions],
    },
  },
  {
    files: ['*.config.{js,mjs,ts,mts}', 'eslint.config.mjs', 'scripts/**'],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    // The Worker's runtime modules (cloudflare:workers, cloudflare:test) exist
    // only inside the Workers runtime.
    files: ['worker/**'],
    rules: {
      'import-x/no-unresolved': ['error', { ignore: ['^cloudflare:'] }],
    },
  },
  prettier,
];
