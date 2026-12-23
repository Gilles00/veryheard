// Proves the hard-coded-string rule (D-031): in the web apps, UI text comes from a message catalogue. Runs the
// repository's real ESLint config on sample files (`node --test`, no extra packages). The samples are not on disk, so
// no TypeScript project holds them: type information is turned off for this run only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';

const eslint = new ESLint({
  cwd: fileURLToPath(new URL('..', import.meta.url)),
  overrideConfig: tseslint.configs.disableTypeChecked,
});

async function lint(filePath, code) {
  const [result] = await eslint.lintText(code, { filePath });
  assert.deepEqual(
    result.messages.filter((message) => message.fatal),
    [],
    'the sample must parse',
  );
  return result.messages.filter((message) => message.ruleId === 'no-restricted-syntax');
}

const uiStringErrors = async (filePath, code) =>
  (await lint(filePath, code)).filter((message) => message.message.includes('D-031'));

const refused = {
  'text between tags': `export const A = () => <p>Hello</p>;`,
  'text in a fragment': `export const A = () => <>Hello</>;`,
  'a string child': `export const A = () => <p>{'Hello'}</p>;`,
  'a template child': 'export const A = (n: number) => <p>{`${String(n)} cases`}</p>;',
  'a literal aria-label': `export const A = () => <button aria-label="Close" />;`,
  'a literal alt': `export const A = () => <img alt="A photo" src="/a.png" />;`,
  'a title in braces': `export const A = () => <abbr title={'Case number'} />;`,
  'a literal placeholder': `export const A = () => <input placeholder="Search" />;`,
  'a static metadata title': `export const metadata = { title: 'Veryheard' };`,
  'a nested metadata description': `export const metadata = { openGraph: { description: 'Get heard' } };`,
  'a generateMetadata title': `export function generateMetadata() { return { title: 'Veryheard' }; }`,
  'an arrow generateMetadata title': `export const generateMetadata = async () => ({ title: 'Veryheard' });`,
  'a string in a ternary child': `export const A = (t: (k: string) => string, open: boolean) => <p>{open ? t('hide') : 'Show'}</p>;`,
  'a fallback string child': `export const A = (name?: string) => <p>{name ?? 'Unknown'}</p>;`,
  'a string after && in an aria-label': `export const A = (busy: boolean) => <div aria-label={busy && 'Loading'} />;`,
};

const allowed = {
  'catalogue calls': `export const A = (t: (k: string) => string) => (
  <section aria-label={t('section')}>
    <h1 title={t('title')}>{t('heading')}</h1>
    <img alt={t('photo')} src="/a.png" />
  </section>
);`,
  'props of a shared component': `import { Placeholder } from '@veryheard/ui/components';
export const A = (t: (k: string) => string) => <Placeholder title={t('title')} line={t('line')} />;`,
  'attributes nobody reads': `export const A = () => <div className="flex" data-testid="home" role="status" id="a" />;`,
  'numbers and empty strings': `export const A = () => <p className="">{0}{''}</p>;`,
  'metadata that is not text': `export const metadata = { icons: { icon: 'data:,' } };`,
  'conditions that are not text': `export const A = (t: (k: string) => string, on: boolean) => (
  <p className={on ? 'font-bold' : 'font-normal'}>{on && <span>{t('on')}</span>}{t('x') ?? ''}</p>
);`,
};

for (const app of ['customer', 'workspace', 'console']) {
  const file = `apps/${app}/app/sample.tsx`;

  for (const [name, code] of Object.entries(refused)) {
    test(`${app}: refuses ${name}`, async () => {
      assert.equal((await uiStringErrors(file, code)).length, 1);
    });
  }

  for (const [name, code] of Object.entries(allowed)) {
    test(`${app}: allows ${name}`, async () => {
      assert.deepEqual(await uiStringErrors(file, code), []);
    });
  }
}

test('the customer app keeps its import boundary beside the string rule', async () => {
  const code = `export const A = () => <p>Hello</p>;\nexport const x = await import('../workspace/app/page.mjs');\n`;
  const messages = await lint('apps/customer/app/sample.tsx', code);
  assert.equal(messages.filter((message) => message.message.includes('D-031')).length, 1);
  assert.equal(messages.filter((message) => message.message.includes('repository-layout.md')).length, 1);
});

test('shared packages are not bound: their components take strings from the app', async () => {
  assert.deepEqual(await uiStringErrors('packages/ui/src/components/sample.tsx', refused['text between tags']), []);
});
