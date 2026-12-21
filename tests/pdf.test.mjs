// Unit test for the built-in fallback PDF writer (src/exportUtils.ts).
// Run: node tests/pdf.test.mjs
import assert from 'node:assert/strict';
import { makePdfBlob } from '../src/exportUtils.ts';

// 1x1 JPEG-ish payload (content does not need to decode for header checks)
const fakeJpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64');
const blob = makePdfBlob(fakeJpeg, 2480, 3508, 210, 297);
assert.equal(blob.type, 'application/pdf');
const text = Buffer.from(await blob.arrayBuffer()).toString('latin1');
assert.ok(text.startsWith('%PDF-1.4'), 'PDF header');
assert.match(text, /MediaBox \[0 0 595\.28 841\.89\]/, 'A4 MediaBox in points');
assert.match(text, /✓|startxref/, 'has xref trailer');
assert.match(text, /\/Subtype \/Image \/Width 2480 \/Height 3508/, 'image XObject dims');

// landscape exactness: 200x100mm -> 566.93 x 283.46 pt
const land = Buffer.from(await makePdfBlob(fakeJpeg, 100, 50, 200, 100).arrayBuffer()).toString('latin1');
assert.match(land, /MediaBox \[0 0 566\.93 283\.46\]/, 'landscape MediaBox');

console.log('ok - fallback PDF writer (header, A4 + landscape MediaBox, image XObject)');
console.log('pdf fallback tests passed');
