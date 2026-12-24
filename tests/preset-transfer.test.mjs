/* Run: node tests/preset-transfer.test.mjs (imports the TS module directly;
   Node >=22.6 strips erasable types, and presetTransfer.ts uses none other) */
import assert from 'node:assert/strict';
import { buildPresetsExport, parsePresetsExport, mergeUserPresets } from '../src/presetTransfer.ts';

let passed = 0;
function check(name, fn) { fn(); passed++; console.log('ok -', name); }

const sample = [
  { name: 'Passport Set', sizes: [{ wCm: 3, hCm: 4, count: 4 }, { wCm: 4, hCm: 6, count: 2 }] },
  { name: 'Mini', sizes: [{ wCm: 2, hCm: 1, count: 8 }] },
];

check('export then import round trips the presets', () => {
  const text = buildPresetsExport(sample);
  const data = JSON.parse(text);
  assert.equal(data.app, 'photo-sheet-maker');
  assert.deepEqual(parsePresetsExport(text), sample);
});

check('accepts a bare array, a userPresets object, and a single preset', () => {
  assert.deepEqual(parsePresetsExport(JSON.stringify(sample)), sample);
  assert.deepEqual(parsePresetsExport(JSON.stringify({ userPresets: sample })), sample);
  assert.deepEqual(parsePresetsExport(JSON.stringify(sample[0])), [sample[0]]);
});

check('rejects text that is not preset JSON', () => {
  assert.equal(parsePresetsExport('not json'), null);
  assert.equal(parsePresetsExport('{"foo": 1}'), null);
  assert.equal(parsePresetsExport('42'), null);
  assert.deepEqual(parsePresetsExport('{"presets": []}'), []);
});

check('skips invalid entries and clamps counts', () => {
  const text = JSON.stringify({ presets: [
    { name: 'Good', sizes: [{ wCm: 3, hCm: 4, count: 250 }, { wCm: -1, hCm: 4, count: 1 }, 'junk'] },
    { name: '  ', sizes: [{ wCm: 3, hCm: 4, count: 1 }] },
    { name: 'NoSizes', sizes: [] },
    { name: 'BadSizes', sizes: [{ wCm: 'x', hCm: 4 }] },
  ]});
  assert.deepEqual(parsePresetsExport(text), [
    { name: 'Good', sizes: [{ wCm: 3, hCm: 4, count: 99 }] },
  ]);
});

check('a repeated name in one file keeps the last entry', () => {
  const text = JSON.stringify({ presets: [
    { name: 'Dup', sizes: [{ wCm: 2, hCm: 3, count: 1 }] },
    { name: 'Dup', sizes: [{ wCm: 3, hCm: 4, count: 5 }] },
  ]});
  assert.deepEqual(parsePresetsExport(text), [
    { name: 'Dup', sizes: [{ wCm: 3, hCm: 4, count: 5 }] },
  ]);
});

check('merge appends new names and replaces same names in place', () => {
  const existing = [
    { name: 'Keep', sizes: [{ wCm: 2, hCm: 3, count: 1 }] },
    { name: 'Replace', sizes: [{ wCm: 2, hCm: 3, count: 1 }] },
  ];
  const imported = [
    { name: 'Replace', sizes: [{ wCm: 4, hCm: 6, count: 7 }] },
    { name: 'New', sizes: [{ wCm: 3, hCm: 5, count: 2 }] },
  ];
  assert.deepEqual(mergeUserPresets(existing, imported), [
    { name: 'Keep', sizes: [{ wCm: 2, hCm: 3, count: 1 }] },
    { name: 'Replace', sizes: [{ wCm: 4, hCm: 6, count: 7 }] },
    { name: 'New', sizes: [{ wCm: 3, hCm: 5, count: 2 }] },
  ]);
});

console.log(`\n${passed} preset transfer checks passed.`);
