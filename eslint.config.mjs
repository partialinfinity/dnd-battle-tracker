import js from '@eslint/js';
import eslintReact from '@eslint-react/eslint-plugin';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import { flatConfigs as importX, createNodeResolver } from 'eslint-plugin-import-x';
import vitest from '@vitest/eslint-plugin';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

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
      // Claude Code's worktrees are whole checkouts: linting them finds a second
      // tsconfig root, and fails.
      '.claude/',
    ],
  },
  {
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
    },
  },
  js.configs.recommended,
  {
    // Named one by one: the plugin's presets add style rules. TypeScript checks
    // the rest, such as undefined components and repeated props, and
    // eslint-plugin-react-hooks checks the Hooks.
    files: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts}'],
    plugins: eslintReact.configs.recommended.plugins,
    rules: Object.fromEntries(
      [
        'dom-no-dangerously-set-innerhtml-with-children',
        'dom-no-find-dom-node',
        'dom-no-hydrate',
        'dom-no-render',
        'dom-no-render-return-value',
        'dom-no-unknown-property',
        'dom-no-unsafe-target-blank',
        'jsx-no-children-prop',
        'jsx-no-comment-textnodes',
        'no-component-will-mount',
        'no-component-will-receive-props',
        'no-component-will-update',
        'no-direct-mutation-state',
        'no-duplicate-key',
        'no-missing-key',
      ].map((rule) => [`@eslint-react/${rule}`, 'error']),
    ),
  },
  reactHooks.configs.flat.recommended,
  jsxA11y.configs.recommended,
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
      'import-x/resolver-next': [
        createNodeResolver({ extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'] }),
      ],
    },
    rules: {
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
