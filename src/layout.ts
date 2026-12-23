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
  marginMM: number;
  gapMM: number;
}

const EPS = 1e-9;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * Pack copies on one page:
 *  - grouped by size in the given order;
 *  - each size group starts on a fresh row;
 *  - within a group, copies fill a row left→right and wrap when the next
 *    copy would exceed the usable width: n·w + (n−1)·gap ≤ usableW;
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
  let rowY = 0; // top of current row, from usable-area top
  let rowIndex = -1;
  let prevRowH = 0;
  let firstRow = true;
  let contentHeightMM = 0;

  for (const size of sizes) {
    const wMM = Number(size.wMM) || 0;
    const hMM = Number(size.hMM) || 0;
    const count = Math.floor(Math.max(0, Number(size.count) || 0));
    if (count <= 0 || wMM <= 0 || hMM <= 0) continue;

    if (wMM > usableWMM + EPS) warnings.push(`oversized-width:${size.id}`);
    if (hMM > usableHMM + EPS) warnings.push(`oversized-height:${size.id}`);

    // perRow from n·w + (n−1)·gap ≤ usableW  ⇔  n ≤ (usableW+gap)/(w+gap);
    // at least 1 so an oversized photo is still placed (and flagged).
    const perRow = Math.max(1, Math.floor((usableWMM + gapMM + EPS) / (wMM + gapMM)));

    for (let i = 0; i < count; i++) {
      const col = i % perRow;
      if (col === 0) {
        if (!firstRow) rowY += prevRowH + gapMM;
        firstRow = false;
        rowIndex += 1;
        prevRowH = hMM;
      }
      const xMM = marginMM + col * (wMM + gapMM);
      const yMM = marginMM + rowY;
      const fitsOnPage =
        xMM + wMM <= paperWMM - marginMM + EPS &&
        yMM + hMM <= paperHMM - marginMM + EPS &&
        wMM <= usableWMM + EPS &&
        hMM <= usableHMM + EPS;
      items.push({ sizeId: size.id, index: i, xMM, yMM, wMM, hMM, row: rowIndex, fitsOnPage });
      contentHeightMM = Math.max(contentHeightMM, rowY + hMM);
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
 * Cut line segments centred in the gap between neighbouring photos.
 * A pair counts as neighbours when their separation equals gapMM exactly
 * and they overlap along the other axis. Only over the overlap is drawn,
 * so different sized rows still get sensible segments. Cutting on these
 * lines leaves half the gap as white padding on each photo.
 */
export function computeGapGuides(items: PlacedItem[], gapMM: number): GapGuideSegment[] {
  const gap = Math.max(0, Number(gapMM) || 0);
  if (gap <= 0) return [];
  const placed = items.filter((it) => it.fitsOnPage);
  const segments: GapGuideSegment[] = [];
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i];
      const b = placed[j];
      const yOverlap = Math.min(a.yMM + a.hMM, b.yMM + b.hMM) - Math.max(a.yMM, b.yMM);
      const xOverlap = Math.min(a.xMM + a.wMM, b.xMM + b.wMM) - Math.max(a.xMM, b.xMM);
      if (yOverlap > EPS) {
        const [left, right] = a.xMM <= b.xMM ? [a, b] : [b, a];
        const sep = right.xMM - (left.xMM + left.wMM);
        if (Math.abs(sep - gap) <= 1e-9) {
          segments.push({
            orientation: 'vertical',
            xMM: left.xMM + left.wMM + gap / 2,
            yMM: Math.max(a.yMM, b.yMM),
            lengthMM: yOverlap,
          });
          continue;
        }
      }
      if (xOverlap > EPS) {
        const [top, bottom] = a.yMM <= b.yMM ? [a, b] : [b, a];
        const sep = bottom.yMM - (top.yMM + top.hMM);
        if (Math.abs(sep - gap) <= 1e-9) {
          segments.push({
            orientation: 'horizontal',
            xMM: Math.max(a.xMM, b.xMM),
            yMM: top.yMM + top.hMM + gap / 2,
            lengthMM: xOverlap,
          });
        }
      }
    }
  }
  return segments;
}

/** Exact conversion helpers. 1 inch = 25.4 mm exactly. */
export function mmToPxAtDpi(mm: number, dpi: number): number {
  return (Number(mm) * Number(dpi)) / 25.4;
}
export function pxPerMmAtDpi(dpi: number): number {
  return Number(dpi) / 25.4;
}
