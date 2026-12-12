module.exports = {
  env: {
    browser: true,
    es2021: true,
    'jest/globals': true,
  },
  globals: {
    // Compile-time constants: vite.config.mjs `define`.
    __BUILD_TIME__: 'readonly',
    __SHARING__: 'readonly',
    __OFFLINE__: 'readonly',
    __HOSTED_URL__: 'readonly',
    vi: 'readonly',
  },
  extends: [
    'plugin:react/recommended',
    'airbnb',
  ],
  parserOptions: {
    ecmaFeatures: {
      jsx: true,
    },
    ecmaVersion: 12,
    sourceType: 'module',
  },
  plugins: [
    'react',
    'jest',
  ],
  rules: {
    'react/prop-types': 'off',
    'react/jsx-filename-extension': 'off',
    // React 19 drops defaultProps on function components: use destructuring defaults.
    'react/require-default-props': 'off',
    'no-unused-vars': [
      'error',
      {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        ignoreRestSiblings: true,
      },
    ],
    'no-eval': ['error', { allowIndirect: true }],
  },
};
