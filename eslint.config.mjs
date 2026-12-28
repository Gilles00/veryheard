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
  // Their message catalogues too (D-031), by package name or by path: each app loads only its own.
  String.raw`(^@veryheard|/packages)/core/messages/[^/]+/(workspace|console)\.json$`,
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

// Every UI string comes from a message catalogue (D-031). In the web apps these may not be literals: text between JSX
// tags, a string or template literal rendered as a JSX child (directly, or as a branch of `?:`, `&&`, `||` or `??`),
// the same in the attributes people read or hear, and the title or description of a page's metadata. Selectors only,
// no plugin; a regex here matches strings only, so `{0}` passes.
const uiStringMessage =
  'UI strings come from the message catalogues (D-031): use getTranslations() or useTranslations().';
const textAttribute = String.raw`/^(alt|title|placeholder|label|aria-(label|description|placeholder|roledescription|valuetext))$/`;
const textLiteral = String.raw`:matches(Literal[value=/\S/], TemplateLiteral)`;
const rendered = (container) => [
  `${container} > ${textLiteral}`,
  `${container} > :matches(ConditionalExpression, LogicalExpression) > ${textLiteral}`,
];
const hardCodedStrings = [
  String.raw`JSXText[value=/\S/]`,
  ...rendered(':matches(JSXElement, JSXFragment) > JSXExpressionContainer'),
  `JSXAttribute[name.name=${textAttribute}] > ${textLiteral}`,
  ...rendered(`JSXAttribute[name.name=${textAttribute}] > JSXExpressionContainer`),
  `:matches(VariableDeclarator[id.name=/^(metadata|generateMetadata)$/], FunctionDeclaration[id.name='generateMetadata']) Property[key.name=/^(title|description|default|template|absolute)$/] > ${textLiteral}`,
].map((selector) => ({ selector, message: uiStringMessage }));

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
      // Deno code: `deno lint` and `deno check` in CI's functions job.
      'supabase/functions/**',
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
    files: ['apps/**/*.{ts,tsx,js,jsx,mjs}'],
    rules: { 'no-restricted-syntax': ['error', ...hardCodedStrings] },
  },
  {
    files: ['apps/customer/**/*.{ts,tsx,js,jsx,mjs}'],
    rules: {
      'no-restricted-imports': ['error', customerBoundary],
      // A later entry replaces a rule's options rather than adding to them, so the string selectors are repeated here.
      'no-restricted-syntax': ['error', ...customerDynamicBoundary, ...hardCodedStrings],
    },
  },
);
