// Every shipped language must cover every English key, with placeholders intact.
// Run: node tests/i18n.test.mjs
import assert from 'node:assert/strict';
import { strings, LANGUAGES } from '../src/i18n.ts';

const enKeys = Object.keys(strings.en);
assert.ok(LANGUAGES.length >= 12, `expected many languages, got ${LANGUAGES.length}`);
for (const { value } of LANGUAGES) {
  const dict = strings[value];
  assert.ok(dict, `missing language ${value}`);
  for (const key of enKeys) {
    assert.ok(typeof dict[key] === 'string' && dict[key].length > 0, `${value}.${key} missing or empty`);
    const enPh = [...strings.en[key].matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    const ph = [...dict[key].matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    assert.deepEqual(ph, enPh, `${value}.${key} placeholders differ`);
  }
}
console.log(`ok - ${LANGUAGES.length} languages x ${enKeys.length} keys, placeholders intact`);
console.log('i18n tests passed');
