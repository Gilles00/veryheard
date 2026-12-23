import { test } from 'node:test';
import assert from 'node:assert/strict';
import { skipReason, startSafari, targets } from './webdriver.ts';

for (const target of targets()) {
  void test(`customer home loads in real Safari (${target})`, { skip: skipReason(target) }, async () => {
    const safari = await startSafari(target);
    try {
      await safari.open('/');
      assert.match(await safari.title(), /Veryheard/);
      await safari.find('main');
    } catch (err) {
      throw new Error(`Failed at ${await safari.where()}`, { cause: err });
    } finally {
      await safari.quit();
    }
  });
}
