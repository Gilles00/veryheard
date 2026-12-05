// Shared ESLint configuration for every JS/TS workspace package (flat config, run from the repository root).
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// The customer app never ships workspace or console code (D-012, D-114; docs/architecture/repository-layout.md).
// Relative paths are matched by their first folder after the `../` steps, so `../../workspace/...` is caught
// wherever the importing file sits; a customer folder may therefore not be named `workspace` or `console`.
const boundaryMessage =
  'The customer app must not import workspace or console modules (repository-layout.md › Boundaries).';
const customerBoundary = {
  patterns: [
    { regex: String.raw`^(\.\./)+(apps/)?(workspace|console)(/|$)`, message: boundaryMessage },
    { regex: String.raw`(^|/)apps/(workspace|console)(/|$)`, message: boundaryMessage },
    { regex: String.raw`^@veryheard/(workspace|console)(/|$)`, message: boundaryMessage },
  ],
};

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/.turbo/**',
      '**/coverage/**',
      'packages/api-client/**',
      'apps/mobile/**',
      'docs/**',
      '.claude/**',
      '.github/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        projectService: { allowDefaultProject: ['*.mjs', 'scripts/*.mjs'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['**/*.mjs', '**/*.js'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    files: ['apps/customer/**/*.{ts,tsx,js,jsx,mjs}'],
    rules: { 'no-restricted-imports': ['error', customerBoundary] },
  },
);
