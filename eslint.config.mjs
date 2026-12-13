// Shared ESLint configuration for every JS/TS workspace package (flat config, run from the repository root).
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// The customer app never ships workspace or console code (D-012, D-114; docs/architecture/repository-layout.md).
// Relative paths are matched by their first folder after the `../` steps, so `../../workspace/...` is caught
// wherever the importing file sits; a customer folder may therefore not be named `workspace` or `console`.
const boundaryMessage =
  'The customer app must not import workspace or console modules (repository-layout.md › Boundaries).';
const forbiddenSources = [
  String.raw`^(\.\./)+(apps/)?(workspace|console)(/|$)`,
  String.raw`(^|/)apps/(workspace|console)(/|$)`,
  String.raw`^@veryheard/(workspace|console)(/|$)`,
];
// Static `import` and `export … from`.
const customerBoundary = {
  patterns: forbiddenSources.map((regex) => ({ regex, message: boundaryMessage })),
};
// `import()` (also behind `next/dynamic`) and `require()`, which no-restricted-imports does not see. esquery regex
// literals cannot hold a `/`, so it is written as `\x2F`.
const customerDynamicBoundary = forbiddenSources.flatMap((source) => {
  const regex = source.replaceAll('/', String.raw`\x2F`);
  return [
    { selector: `ImportExpression[source.value=/${regex}/]`, message: boundaryMessage },
    { selector: `CallExpression[callee.name='require'][arguments.0.value=/${regex}/]`, message: boundaryMessage },
  ];
});

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/.turbo/**',
      '**/coverage/**',
      'packages/api-client/**',
      // Copied into packages/api-client by `pnpm codegen` and type-checked there; they import generated files.
      'scripts/codegen/templates/**',
      'apps/mobile/**',
      'apps/api/**',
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
    rules: {
      'no-restricted-imports': ['error', customerBoundary],
      'no-restricted-syntax': ['error', ...customerDynamicBoundary],
    },
  },
);
