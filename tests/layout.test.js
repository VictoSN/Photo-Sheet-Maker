/* Run: node tests/layout.test.js  (imports the TS engine directly;
   Node >=22.6 strips erasable types, and layout.ts uses none other) */
import assert from 'node:assert/strict';
import { computeLayout, computeGapGuides, PAPER_PRESETS, mmToPxAtDpi, pxPerMmAtDpi } from '../src/layout.ts';

let passed = 0;
function check(name, fn) { fn(); passed++; console.log('ok -', name); }
const approx = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

// --- mm -> px at 300 DPI is exact -------------------------------------------------
check('300 DPI: 25.4mm = 300px, 210mm A4 width = 2480.314...px', () => {
  assert.equal(mmToPxAtDpi(25.4, 300), 300);
  assert.ok(approx(mmToPxAtDpi(210, 300), 210 * 300 / 25.4, 1e-9));
  assert.ok(approx(pxPerMmAtDpi(300), 11.811023622047244, 1e-12));
  assert.ok(approx(mmToPxAtDpi(297, 300), 3507.8740157480315, 1e-9));
});

// --- A4: Passport preset packs in rows, one group per row block -------------------
check('A4 Passport (3x4 x4 + 4x6 x4, m10 g2) fits, grouped by size', () => {
  const r = computeLayout({ paperWMM: 210, paperHMM: 297, marginMM: 10, gapMM: 2, sizes: [
    { id: 'a', wMM: 30, hMM: 40, count: 4 },
    { id: 'b', wMM: 40, hMM: 60, count: 4 },
  ]});
  assert.equal(r.totalCopies, 8);
  assert.equal(r.fits, true); assert.equal(r.warning, false);
  // usable 190 wide: 3x4cm -> 5/row (5*30+4*2=158, 6 would be 190? 6*30+5*2=190 exactly -> 6/row)
  // 4 copies in one row at x = 10,42,74,106
  assert.deepEqual(r.items.filter(i => i.sizeId === 'a').map(i => i.xMM), [10, 42, 74, 106]);
  assert.ok(r.items.filter(i => i.sizeId === 'a').every(i => i.yMM === 10));
  // second group starts a fresh row BELOW first: y = 10 + 40 + 2 = 52
  assert.ok(r.items.filter(i => i.sizeId === 'b').every(i => i.yMM === 52));
  assert.ok(approx(r.contentHeightMM, 40 + 2 + 60));
  // right/bottom edges inside usable area
  const right = 210 - 10, bottom = 297 - 10;
  assert.ok(r.items.every(i => i.xMM + i.wMM <= right + 1e-9 && i.yMM + i.hMM <= bottom + 1e-9));
});

// --- Wrapping: copies wrap within group, each size starts new row -----------------
check('A4 wrap: 4x6cm x12 wraps 4+4+4 (usable 190, per row floor(192/42)=4)', () => {
  const r = computeLayout({ paperWMM: 210, paperHMM: 297, marginMM: 10, gapMM: 2, sizes: [
    { id: 'a', wMM: 40, hMM: 60, count: 12 },
  ]});
  const ys = [...new Set(r.items.map(i => i.yMM))];
  assert.deepEqual(ys, [10, 72, 134]); // 10, 10+62, 10+124
  assert.equal(r.fits, true);
  // second size must start below, not beside the wrapped remainder
  const r2 = computeLayout({ paperWMM: 210, paperHMM: 297, marginMM: 10, gapMM: 2, sizes: [
    { id: 'a', wMM: 40, hMM: 60, count: 5 },
    { id: 'b', wMM: 30, hMM: 40, count: 1 },
  ]});
  assert.equal(r2.items[5].yMM, 10 + 62 + 62); // after row2 of group a: y=10+62(group a second row)+62
});

// --- F4 ---------------------------------------------------------------------------
check('F4 215x330: usable width 195 (m10), 4x6cm x4 per row', () => {
  assert.deepEqual(PAPER_PRESETS.F4, { wMM: 215, hMM: 330 });
  const r = computeLayout({ paperWMM: 215, paperHMM: 330, marginMM: 10, gapMM: 2, sizes: [
    { id: 'a', wMM: 40, hMM: 60, count: 8 },
  ]});
  assert.deepEqual(r.items.slice(0, 4).map(i => i.xMM), [10, 52, 94, 136]);
  assert.equal(r.items[4].yMM, 72); // wrapped
  assert.equal(r.fits, true);
});

// --- Custom paper -----------------------------------------------------------------
check('Custom 100x150mm m5 g0: exact fit boundary counts as fitting', () => {
  const r = computeLayout({ paperWMM: 100, paperHMM: 150, marginMM: 5, gapMM: 0, sizes: [
    { id: 'a', wMM: 45, hMM: 70, count: 2 }, // 2*45=90 = usable width exactly
  ]});
  assert.equal(r.items[0].xMM, 5); assert.equal(r.items[1].xMM, 50);
  assert.equal(r.fits, true);
  const over = computeLayout({ paperWMM: 100, paperHMM: 150, marginMM: 5, gapMM: 0, sizes: [
    { id: 'a', wMM: 45, hMM: 70, count: 5 }, // rows at y 5,75,145 -> third row bottom 215 > 145
  ]});
  assert.equal(over.fits, false); assert.equal(over.warning, true);
  assert.ok(over.warnings.includes('does-not-fit'));
  assert.equal(over.items[4].fitsOnPage, false);
  assert.equal(over.items[0].fitsOnPage, true);
});

// --- Overflow warning + oversized ---------------------------------------------------
check('Oversized single photo wider than usable width warns and is flagged', () => {
  const r = computeLayout({ paperWMM: 102, paperHMM: 152, marginMM: 10, gapMM: 2, sizes: [
    { id: 'big', wMM: 100, hMM: 60, count: 1 }, // usable 82 wide
  ]});
  assert.equal(r.warning, true);
  assert.ok(r.warnings.some(w => w.startsWith('oversized-width')));
  assert.equal(r.items[0].fitsOnPage, false);
});

check('Zero margin / zero gap edge case: fills to page edges', () => {
  const r = computeLayout({ paperWMM: 210, paperHMM: 297, marginMM: 0, gapMM: 0, sizes: [
    { id: 'a', wMM: 105, hMM: 99, count: 4 },
  ]});
  assert.deepEqual(r.items.map(i => [i.xMM, i.yMM]), [[0, 0], [105, 0], [0, 99], [105, 99]]);
  assert.ok(approx(r.contentHeightMM, 198));
  assert.equal(r.fits, true);
});

check('Empty / zero counts produce no items and no warning', () => {
  const r = computeLayout({ paperWMM: 210, paperHMM: 297, marginMM: 10, gapMM: 2, sizes: [
    { id: 'a', wMM: 30, hMM: 40, count: 0 },
  ]});
  assert.equal(r.totalCopies, 0); assert.equal(r.fits, true); assert.equal(r.rows, 0);
});

check('Items never overlap each other', () => {
  const r = computeLayout({ paperWMM: 210, paperHMM: 297, marginMM: 8, gapMM: 3, sizes: [
    { id: 'a', wMM: 30, hMM: 40, count: 9 },
    { id: 'b', wMM: 40, hMM: 60, count: 7 },
    { id: 'c', wMM: 20, hMM: 10, count: 11 },
  ]});
  for (let i = 0; i < r.items.length; i++) for (let j = i + 1; j < r.items.length; j++) {
    const a = r.items[i], b = r.items[j];
    const overlap = a.xMM < b.xMM + b.wMM && b.xMM < a.xMM + a.wMM &&
                    a.yMM < b.yMM + b.hMM && b.yMM < a.yMM + a.hMM;
    assert.equal(overlap, false, `overlap ${i}/${j}`);
  }
});

// --- Gap cut guides: half-gap offset on all four sides of every photo ----------
check('Gap guides ring every photo at half the gap, outer sides included', () => {
  const r = computeLayout({ paperWMM: 210, paperHMM: 297, marginMM: 10, gapMM: 2, sizes: [
    { id: 'a', wMM: 30, hMM: 40, count: 4 },
  ]});
  const segs = computeGapGuides(r.items, 2);
  const verts = segs.filter(s => s.orientation === 'vertical');
  const horizs = segs.filter(s => s.orientation === 'horizontal');
  // Verticals: outer left 9, mid-gap 41/73/105, outer right 137 (half of 2mm gap)
  assert.deepEqual(verts.map(s => s.xMM), [9, 41, 73, 105, 137]);
  assert.ok(verts.every(s => s.yMM === 9 && s.lengthMM === 42));
  // Horizontals merge into one top line and one bottom line across the row
  assert.deepEqual(horizs.map(s => s.yMM), [9, 51]);
  assert.ok(horizs.every(s => s.xMM === 9 && s.lengthMM === 128));
  const wrapped = computeLayout({ paperWMM: 210, paperHMM: 297, marginMM: 10, gapMM: 2, sizes: [
    { id: 'a', wMM: 40, hMM: 60, count: 8 },
  ]});
  const segs2 = computeGapGuides(wrapped.items, 2);
  const horiz2 = segs2.filter(s => s.orientation === 'horizontal');
  // Outer top, mid-gap between rows, and outer bottom all present and merged
  assert.deepEqual(horiz2.map(s => s.yMM), [9, 71, 133]);
  assert.ok(horiz2.every(s => s.xMM === 9 && s.lengthMM === 168));
  const verts2 = segs2.filter(s => s.orientation === 'vertical');
  assert.deepEqual(verts2.map(s => s.xMM), [9, 51, 93, 135, 177]);
  assert.ok(verts2.every(s => s.yMM === 9 && s.lengthMM === 124));
  // A 4mm gap offsets the ring by 2mm on every side
  const gap4 = computeLayout({ paperWMM: 210, paperHMM: 297, marginMM: 10, gapMM: 4, sizes: [
    { id: 'a', wMM: 30, hMM: 40, count: 2 },
  ]});
  const segs4 = computeGapGuides(gap4.items, 4);
  assert.deepEqual(segs4.filter(s => s.orientation === 'vertical').map(s => s.xMM), [8, 42, 76]);
  assert.deepEqual(segs4.filter(s => s.orientation === 'horizontal').map(s => s.yMM), [8, 52]);
  assert.equal(computeGapGuides(wrapped.items, 0).length, 0);
  // Overflow copies are excluded, leaving only the one fitting photo ring
  const overflowOnly = computeLayout({ paperWMM: 100, paperHMM: 150, marginMM: 5, gapMM: 2, sizes: [
    { id: 'a', wMM: 45, hMM: 70, count: 5 },
  ]});
  const overflowSegs = computeGapGuides(overflowOnly.items, 2);
  assert.equal(overflowSegs.length, 4);
  assert.ok(overflowSegs.every(s => (s.orientation === 'vertical' ? s.xMM >= 4 && s.xMM <= 51 : s.yMM >= 4 && s.yMM <= 76)));
});

console.log(`\n${passed} layout tests passed`);
