/**
 * Pure layout engine — all geometry in millimetres, page origin (0,0) at the
 * top-left corner of the sheet, printable area inset by marginMM.
 * Framework-free so it can be unit-tested in Node exactly as the app runs it.
 */

export interface PaperSizeMM {
  wMM: number;
  hMM: number;
}

export const PAPER_PRESETS: Record<string, PaperSizeMM> = {
  A4: { wMM: 210, hMM: 297 },
  F4: { wMM: 215, hMM: 330 },
  A5: { wMM: 148, hMM: 210 },
  Letter: { wMM: 215.9, hMM: 279.4 },
  Legal: { wMM: 215.9, hMM: 355.6 },
  '4R': { wMM: 102, hMM: 152 },
  '5R': { wMM: 127, hMM: 178 },
};

export interface LayoutSizeInput {
  id: string;
  wMM: number;
  hMM: number;
  count: number;
}

export interface PlacedItem {
  sizeId: string;
  index: number;
  xMM: number;
  yMM: number;
  wMM: number;
  hMM: number;
  row: number;
  fitsOnPage: boolean;
}

export interface LayoutOptions {
  paperWMM: number;
  paperHMM: number;
  marginMM: number;
  gapMM: number;
  sizes: LayoutSizeInput[];
  /** 'optimized' (default) packs mixed sizes together with column
   *  stacking. 'grouped' is the original packing where each size starts
   *  a fresh row and wraps only within its own group (Phase 55). */
  packMode?: 'optimized' | 'grouped';
}

export interface LayoutResult {
  items: PlacedItem[];
  rows: number;
  totalCopies: number;
  fits: boolean;
  warning: boolean;
  /** e.g. 'does-not-fit', 'oversized-width:<id>' */
  warnings: string[];
  usableWMM: number;
  usableHMM: number;
  contentHeightMM: number;
  /** Top margin + stacked photos and row gaps + bottom margin. This is
   *  the scrap strip height the preview bracket shows (Phase 54). */
  stripHeightMM: number;
  marginMM: number;
  gapMM: number;
}

const EPS = 1e-9;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * Pack copies on one page (Phase 52):
 *  - copies are queued tallest first (ties broken by width, then input
 *    order), so the tallest photos define each row height;
 *  - copies fill a row left→right across size boundaries, wrapping to a
 *    fresh row only when the next copy would exceed the usable width, so
 *    shorter sizes reuse the width beside taller ones and the stacked
 *    height shrinks to the minimum the rows need;
 *  - a copy that fits under an earlier copy in the same row band stacks
 *    there (Phase 53), so several short photos can pile in one column
 *    beside a tall photo instead of each taking a fresh row;
 *  - rows stay aligned bands, which keeps straight horizontal cuts
 *    possible between rows;
 *  - the 'grouped' mode instead keeps the original order, starts each
 *    size on a fresh row, and wraps only within the size group;
 *  - items below the usable height are still returned, flagged
 *    fitsOnPage:false, so the UI can warn and show them clipped.
 */
export function computeLayout(opts: LayoutOptions): LayoutResult {
  const paperWMM = Math.max(0, Number(opts.paperWMM) || 0);
  const paperHMM = Math.max(0, Number(opts.paperHMM) || 0);
  const marginMM = clamp(Number(opts.marginMM) || 0, 0, Math.min(paperWMM, paperHMM) / 2);
  const gapMM = Math.max(0, Number(opts.gapMM) || 0);
  const sizes = Array.isArray(opts.sizes) ? opts.sizes : [];

  const usableWMM = Math.max(0, paperWMM - 2 * marginMM);
  const usableHMM = Math.max(0, paperHMM - 2 * marginMM);

  const warnings: string[] = [];
  const items: PlacedItem[] = [];

  interface QueuedCopy { sizeId: string; index: number; wMM: number; hMM: number; seq: number }
  const queue: QueuedCopy[] = [];
  let seq = 0;
  for (const size of sizes) {
    const wMM = Number(size.wMM) || 0;
    const hMM = Number(size.hMM) || 0;
    const count = Math.floor(Math.max(0, Number(size.count) || 0));
    if (count <= 0 || wMM <= 0 || hMM <= 0) continue;

    if (wMM > usableWMM + EPS) warnings.push(`oversized-width:${size.id}`);
    if (hMM > usableHMM + EPS) warnings.push(`oversized-height:${size.id}`);

    for (let i = 0; i < count; i++) queue.push({ sizeId: size.id, index: i, wMM, hMM, seq: seq++ });
  }
  // Tallest first so each row height is set by its first copy and shorter
  // copies only ever fill leftover width beside taller ones (Phase 52).
  queue.sort((a, b) => b.hMM - a.hMM || b.wMM - a.wMM || a.seq - b.seq);

  let contentHeightMM = 0;
  let rowIndex = -1;

  if ((opts.packMode ?? 'optimized') === 'grouped') {
    // Original packing (Phase 55 grouped mode): sizes in input order,
    // each size starts a fresh row, copies wrap within the group.
    let gRowY = 0;
    let gPrevRowH = 0;
    let gFirstRow = true;
    const fitsPage = (xMM: number, yMM: number, wMM: number, hMM: number) =>
      xMM + wMM <= paperWMM - marginMM + EPS &&
      yMM + hMM <= paperHMM - marginMM + EPS &&
      wMM <= usableWMM + EPS &&
      hMM <= usableHMM + EPS;
    for (const size of sizes) {
      const wMM = Number(size.wMM) || 0;
      const hMM = Number(size.hMM) || 0;
      const count = Math.floor(Math.max(0, Number(size.count) || 0));
      if (count <= 0 || wMM <= 0 || hMM <= 0) continue;
      // perRow from n·w + (n−1)·gap ≤ usableW, at least 1 for oversized.
      const perRow = Math.max(1, Math.floor((usableWMM + gapMM + EPS) / (wMM + gapMM)));
      for (let i = 0; i < count; i++) {
        const col = i % perRow;
        if (col === 0) {
          if (!gFirstRow) gRowY += gPrevRowH + gapMM;
          gFirstRow = false;
          rowIndex += 1;
          gPrevRowH = hMM;
        }
        const xMM = marginMM + col * (wMM + gapMM);
        const yMM = marginMM + gRowY;
        items.push({
          sizeId: size.id, index: i, xMM, yMM, wMM, hMM,
          row: rowIndex, fitsOnPage: fitsPage(xMM, yMM, wMM, hMM),
        });
        contentHeightMM = Math.max(contentHeightMM, gRowY + hMM);
      }
    }
  } else {
  let rowY = 0; // top of current row, from usable-area top
  let rowH = 0;
  let cursorX = 0; // right edge of the last column slot placed in the row
  // Columns in the current band. A column starts with a top aligned copy
  // and shorter copies stack below it inside the band height (Phase 53).
  interface Column { xMM: number; wMM: number; usedHMM: number }
  let columns: Column[] = [];

  for (const copy of queue) {
    const { wMM, hMM } = copy;
    let relX = 0;
    let relY = rowY;
    if (columns.length === 0) {
      rowIndex += 1;
      rowH = hMM;
      columns = [{ xMM: 0, wMM, usedHMM: hMM }];
      cursorX = wMM;
    } else {
      // Best stack column: exact width match first, then the tightest fit
      // in the remaining band height, then the leftmost column.
      let best = -1;
      let bestWidthSlack = Infinity;
      let bestHeightSlack = Infinity;
      for (let c = 0; c < columns.length; c++) {
        const col = columns[c];
        if (wMM > col.wMM + EPS) continue;
        const usedAfter = col.usedHMM + gapMM + hMM;
        if (usedAfter > rowH + EPS) continue;
        const widthSlack = col.wMM - wMM;
        const heightSlack = rowH - usedAfter;
        if (widthSlack < bestWidthSlack - EPS ||
            (Math.abs(widthSlack - bestWidthSlack) <= EPS && heightSlack < bestHeightSlack - EPS)) {
          best = c;
          bestWidthSlack = widthSlack;
          bestHeightSlack = heightSlack;
        }
      }
      if (best >= 0) {
        const col = columns[best];
        relX = col.xMM;
        relY = rowY + col.usedHMM + gapMM;
        col.usedHMM += gapMM + hMM;
      } else if (cursorX + gapMM + wMM <= usableWMM + EPS) {
        cursorX += gapMM;
        relX = cursorX;
        relY = rowY;
        columns.push({ xMM: relX, wMM, usedHMM: hMM });
        cursorX += wMM;
      } else {
        rowY += rowH + gapMM;
        rowIndex += 1;
        rowH = hMM;
        relX = 0;
        relY = rowY;
        columns = [{ xMM: 0, wMM, usedHMM: hMM }];
        cursorX = wMM;
      }
    }
    const xMM = marginMM + relX;
    const yMM = marginMM + relY;
    const fitsOnPage =
      xMM + wMM <= paperWMM - marginMM + EPS &&
      yMM + hMM <= paperHMM - marginMM + EPS &&
      wMM <= usableWMM + EPS &&
      hMM <= usableHMM + EPS;
    items.push({ sizeId: copy.sizeId, index: copy.index, xMM, yMM, wMM, hMM, row: rowIndex, fitsOnPage });
    contentHeightMM = Math.max(contentHeightMM, rowY + rowH);
  }
  }

  const fits =
    items.every((it) => it.fitsOnPage) && contentHeightMM <= usableHMM + EPS;
  if (!fits && items.length) warnings.push('does-not-fit');

  return {
    items,
    rows: items.length ? rowIndex + 1 : 0,
    totalCopies: items.length,
    fits,
    warning: !fits,
    warnings,
    usableWMM,
    usableHMM,
    contentHeightMM,
    stripHeightMM: 2 * marginMM + contentHeightMM,
    marginMM,
    gapMM,
  };
}

export interface GapGuideSegment {
  orientation: 'vertical' | 'horizontal';
  /** Start point in page mm coordinates. */
  xMM: number;
  yMM: number;
  /** Segment length in mm along its orientation. */
  lengthMM: number;
}

/**
 * Cut line segments around every photo, offset by half the gap on all
 * four sides (Phase 51). Between neighbouring photos the neighbouring
 * offsets coincide at the centre of the shared gap. On the outside of
 * the sheet the same half-gap offset lands in the margin. Cutting along
 * these lines leaves half the gap as white padding on every side of
 * each photo. Each photo contributes its four expanded edges, then
 * collinear overlapping or touching intervals merge into single lines,
 * so shared edges draw once and corners join up. Lines that would fall
 * outside the page (margin smaller than half the gap) are skipped.
 */
export function computeGapGuides(items: PlacedItem[], gapMM: number): GapGuideSegment[] {
  const gap = Math.max(0, Number(gapMM) || 0);
  if (gap <= 0) return [];
  const half = gap / 2;
  interface Raw { orientation: 'vertical' | 'horizontal'; coord: number; start: number; end: number }
  const raw: Raw[] = [];
  const push = (orientation: Raw['orientation'], coord: number, start: number, end: number) => {
    if (coord < -EPS || end < -EPS) return;
    const s = Math.max(0, start);
    if (end - s > EPS) raw.push({ orientation, coord, start: s, end });
  };
  for (const it of items) {
    if (!it.fitsOnPage) continue;
    const left = it.xMM - half;
    const right = it.xMM + it.wMM + half;
    const top = it.yMM - half;
    const bottom = it.yMM + it.hMM + half;
    push('vertical', left, top, bottom);
    push('vertical', right, top, bottom);
    push('horizontal', top, left, right);
    push('horizontal', bottom, left, right);
  }
  const byLine = new Map<string, Raw[]>();
  for (const seg of raw) {
    const key = `${seg.orientation}:${seg.coord.toFixed(9)}`;
    const list = byLine.get(key);
    if (list) list.push(seg);
    else byLine.set(key, [seg]);
  }
  const merged: Raw[] = [];
  for (const list of byLine.values()) {
    list.sort((a, b) => a.start - b.start);
    let cur: Raw | null = null;
    for (const seg of list) {
      if (cur && seg.start <= cur.end + EPS) {
        cur.end = Math.max(cur.end, seg.end);
      } else {
        if (cur) merged.push(cur);
        cur = { ...seg };
      }
    }
    if (cur) merged.push(cur);
  }
  const toSegment = (s: Raw): GapGuideSegment => s.orientation === 'vertical'
    ? { orientation: s.orientation, xMM: s.coord, yMM: s.start, lengthMM: s.end - s.start }
    : { orientation: s.orientation, xMM: s.start, yMM: s.coord, lengthMM: s.end - s.start };
  return merged.map(toSegment).sort((a, b) =>
    a.orientation === b.orientation
      ? (a.orientation === 'vertical' ? a.xMM - b.xMM || a.yMM - b.yMM : a.yMM - b.yMM || a.xMM - b.xMM)
      : a.orientation === 'vertical' ? -1 : 1);
}

/** Exact conversion helpers. 1 inch = 25.4 mm exactly. */
export function mmToPxAtDpi(mm: number, dpi: number): number {
  return (Number(mm) * Number(dpi)) / 25.4;
}
export function pxPerMmAtDpi(dpi: number): number {
  return Number(dpi) / 25.4;
}
