import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ChangeEvent, DragEvent as ReactDragEvent, PointerEvent as ReactPointerEvent } from 'react';
import { Analytics } from "@vercel/analytics/react"
import { jsPDF } from 'jspdf';
import { computeLayout, computeGapGuides, mmToPxAtDpi, pxPerMmAtDpi, PAPER_PRESETS } from './layout';
import type { LayoutResult } from './layout';
import { translate, LANGUAGES } from './i18n';
import { APP_VERSION_LABEL } from './version';
import { downloadBlob, makePdfBlob } from './exportUtils';
import { buildPresetsExport, mergeUserPresets, parsePresetsExport, PRESETS_EXPORT_FILENAME } from './presetTransfer';
import {
  IconCamera, IconClose, IconDoc, IconDownload, IconFit, IconFlip,
  IconGrid, IconImage, IconMinus, IconPaste, IconPlus, IconPrint, IconReset, IconUpload, IconExternal, IconSliders, IconShare, IconRotate, IconSwapCamera, IconFlash, IconExpand, IconChevron,
} from './icons';
import type { StringKey } from './i18n';
import type {
  ColorMode, CropRatioMode, CropState, ExportResolution, Lang, LoadedImage, PaperPresetKey, PhotoSize, RotationDeg, Settings, SizeCropBox, UserPreset, UserPresetSize,
} from './types';

const STORAGE_KEY = 'photoSheetMaker.v1';
/** Pseudo size id holding the shared crop box when no photo sizes exist. */
const SHARED_CROP_ID = '__shared__';
const MAX_COUNT = 99;
/** Vercel Analytics loads /_vercel/insights/script.js, which only exists on Vercel deploys. Skip it on local hosts so local preview stays error free. */
const ANALYTICS_ENABLED = typeof window !== 'undefined'
  && window.location.hostname !== 'localhost'
  && window.location.hostname !== '127.0.0.1'
  && window.location.hostname !== '';

let idCounter = 0;
function uid(): string {
  idCounter += 1;
  return `s${Date.now().toString(36)}${idCounter}`;
}
function clampNum(v: number, lo: number, hi: number, fallback: number): number {
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
}
function clampInt(v: number, lo: number, hi: number, fallback: number): number {
  const n = Math.round(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
}
function fmtCm(v: number): string {
  return String(Math.round(v * 10) / 10);
}
function trimNum(v: number): string {
  return String(Math.round(v * 10) / 10);
}
function labelOf(size: { wCm: number; hCm: number }): string {
  return `${fmtCm(size.wCm)}×${fmtCm(size.hCm)}`;
}
function gcd2(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) { const r = x % y; x = y; y = r; }
  return x || 1;
}
/** Best simple "w:h" fraction for an aspect value, for the freeform readout. */
function formatAspectFraction(aspect: number): string {
  let best = '';
  let bestErr = Infinity;
  for (let q = 1; q <= 16; q++) {
    const p = Math.max(1, Math.round(aspect * q));
    const err = Math.abs(p / q - aspect) / Math.max(0.0001, aspect);
    if (err < bestErr) { bestErr = err; best = `${p}:${q}`; }
  }
  if (bestErr < 0.02) return best;
  const p = Math.max(1, Math.round(aspect * 100));
  const g = gcd2(p, 100);
  return `${p / g}:${100 / g}`;
}

/** Reduced "w:h" label for a centimetre size, for the crop ratio dropdown. */
function ratioFractionLabel(wCm: number, hCm: number): string {
  const w = Math.round(wCm * 10);
  const h = Math.round(hCm * 10);
  const g = gcd2(w, h);
  return `${w / g}:${h / g}`;
}
const DEFAULT_CROP: CropState = {
  flip: false, rotation: 0, boxes: {},
};

function defaultSizes(): PhotoSize[] {
  return [
    { id: uid(), wCm: 2, hCm: 3, count: 0 },
    { id: uid(), wCm: 3, hCm: 4, count: 4 },
    { id: uid(), wCm: 4, hCm: 6, count: 4 },
    { id: uid(), wCm: 3, hCm: 5, count: 0 },
    { id: uid(), wCm: 2, hCm: 1, count: 0 },
  ];
}

function defaultSettings(): Settings {
  return {
    lang: 'en',
    paperPreset: 'A4',
    orientation: 'portrait',
    colorMode: 'color',
    sidebarWidth: 360,
    previewZoom: 1,
    customWMM: 100,
    customHMM: 150,
    marginMM: 10,
    gapMM: 2,
    guides: true,
    gapGuides: false,
    optimizePacking: true,
    whiteBg: true,
    exportResolution: 300,
    backgroundColor: '#ffffff',
    backgroundMode: 'white',
    sizes: defaultSizes(),
    userPresets: [],
    crop: { ...DEFAULT_CROP, boxes: {} },
  };
}

function normalizeCrop(raw: Partial<CropState> | undefined): CropState {
  const rotations: RotationDeg[] = [0, 90, 180, 270];
  const rot = rotations.includes(raw?.rotation as RotationDeg) ? (raw?.rotation as RotationDeg) : 0;
  const ratios: CropRatioMode[] = ['size', '34', '43', 'free', 'native', 'custom'];
  const boxes: Record<string, { cx: number; cy: number; wFrac: number; hFrac?: number; ratio?: CropRatioMode; aspect?: number }> = {};
  if (raw?.boxes && typeof raw.boxes === 'object') {
    for (const [id, b] of Object.entries(raw.boxes)) {
      if (!b || typeof b !== 'object') continue;
      const box: { cx: number; cy: number; wFrac: number; hFrac?: number; ratio?: CropRatioMode; aspect?: number } = {
        cx: clampNum(Number(b.cx), 0, 1, 0.5),
        cy: clampNum(Number(b.cy), 0, 1, 0.5),
        wFrac: clampNum(Number(b.wFrac), 0.02, 1, 1),
      };
      if (Number.isFinite(Number(b.hFrac))) box.hFrac = clampNum(Number(b.hFrac), 0.02, 1, 1);
      if (ratios.includes(b.ratio as CropRatioMode)) box.ratio = b.ratio as CropRatioMode;
      if (Number.isFinite(Number(b.aspect)) && Number(b.aspect) > 0) box.aspect = clampNum(Number(b.aspect), 0.05, 20, 1);
      boxes[id] = box;
    }
  }
  return { flip: !!raw?.flip, rotation: rot, boxes };
}

/** Largest box of the given aspect that fits inside the photo. */
function fitWidthFraction(photoW: number, photoH: number, aspect: number): number {
  return Math.min(1, (photoH * aspect) / Math.max(1, photoW));
}

interface ResolvedBox {
  cx: number;
  cy: number;
  wFrac: number;
  hFrac: number;
  /** Effective width over height aspect in photo pixels. */
  aspect: number;
  ratio: CropRatioMode;
}

/**
 * The shared crop box stored on any size, if one exists. Since Phase 44
 * every edit mirrors the same box onto all sizes, so any stored box
 * represents the current crop. Used to seed sizes created after cropping.
 */
function sharedCropBox(crop: CropState): SizeCropBox | undefined {
  return Object.values(crop.boxes).find((b) => b && typeof b === 'object');
}

/** Effective box for a size: stored box clamped inside the photo, else full fit. */
function resolveBox(
  size: { id: string; wCm: number; hCm: number },
  crop: CropState,
  photoW: number,
  photoH: number,
): ResolvedBox {
  const stored = crop.boxes[size.id] ?? sharedCropBox(crop);
  const ratio: CropRatioMode = stored?.ratio ?? 'native';
  const sizeAspect = size.wCm / size.hCm;
  if (ratio === 'free' && stored?.hFrac) {
    const wFrac = clampNum(stored.wFrac, 0.02, 1, 1);
    const hFrac = clampNum(stored.hFrac, 0.02, 1, 1);
    return {
      wFrac,
      hFrac,
      aspect: (wFrac * photoW) / Math.max(1, hFrac * photoH),
      ratio,
      cx: clampNum(stored.cx, wFrac / 2, 1 - wFrac / 2, 0.5),
      cy: clampNum(stored.cy, hFrac / 2, 1 - hFrac / 2, 0.5),
    };
  }
  const aspect = ratio === '34' ? 3 / 4
    : ratio === '43' ? 4 / 3
    : ratio === 'native' ? photoW / Math.max(1, photoH)
    : ratio === 'custom' && stored?.aspect ? stored.aspect
    : sizeAspect;
  const fitW = fitWidthFraction(photoW, photoH, aspect);
  const wFrac = stored ? clampNum(stored.wFrac, 0.02, fitW, fitW) : fitW;
  const hFrac = (wFrac * photoW) / aspect / photoH;
  return {
    wFrac,
    hFrac,
    aspect,
    ratio,
    cx: clampNum(stored?.cx ?? 0.5, wFrac / 2, 1 - wFrac / 2, 0.5),
    cy: clampNum(stored?.cy ?? 0.5, hFrac / 2, 1 - hFrac / 2, 0.5),
  };
}

/**
 * Mobile devices should delegate photography to the system camera app.
 * It owns flash, HDR, and focus controls that getUserMedia torch support
 * often cannot reach from a web page. Desktop keeps the in-app camera.
 */
function prefersNativeCamera(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(max-width: 900px)').matches ||
    window.matchMedia('(pointer: coarse)').matches ||
    /Android|iPhone|iPad/i.test(navigator.userAgent)
  );
}

function loadInitialSettings(): Settings {
  const base = defaultSettings();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<Settings>;
    const merged: Settings = { ...base, ...saved };
    if (Array.isArray(saved.sizes) && saved.sizes.length) {
      merged.sizes = saved.sizes
        .filter((s): s is PhotoSize => !!s && typeof s.id === 'string')
        .map((s) => ({
          id: String(s.id),
          wCm: clampNum(Number(s.wCm), 0.5, 100, 3),
          hCm: clampNum(Number(s.hCm), 0.5, 100, 4),
          count: clampInt(Number(s.count), 0, MAX_COUNT, 0),
        }));
      if (!merged.sizes.length) merged.sizes = base.sizes;
    }
    if (!LANGUAGES.some((l) => l.value === merged.lang)) merged.lang = 'en';
    if (merged.colorMode !== 'color' && merged.colorMode !== 'grayscale') merged.colorMode = 'color';
    if (![300, 600].includes(merged.exportResolution)) merged.exportResolution = 300;
    merged.gapGuides = !!merged.gapGuides;
    merged.optimizePacking = merged.optimizePacking !== false;
    if (!Array.isArray(merged.userPresets)) merged.userPresets = [];
    merged.crop = normalizeCrop(merged.crop);
    if (!['white', 'red', 'blue', 'custom'].includes(merged.backgroundMode)) {
      merged.backgroundMode = 'white';
    }
    if (saved.backgroundMode && ['white', 'red', 'blue', 'custom'].includes(saved.backgroundMode)) {
      merged.backgroundMode = saved.backgroundMode;
    }
    return merged;
  } catch {
    return base;
  }
}

interface BuiltinPreset {
  key: StringKey;
  parts: Array<{ label: string; wCm: number; hCm: number; count: number }>;
}
const BUILTIN_PRESETS: BuiltinPreset[] = [
  { key: 'builtinPassport', parts: [{ label: '3×4', wCm: 3, hCm: 4, count: 4 }, { label: '4×6', wCm: 4, hCm: 6, count: 4 }] },
  { key: 'builtinIdMix', parts: [{ label: '2×3', wCm: 2, hCm: 3, count: 6 }, { label: '3×4', wCm: 3, hCm: 4, count: 4 }, { label: '4×6', wCm: 4, hCm: 6, count: 2 }] },
  { key: 'builtinMini', parts: [{ label: '2×1', wCm: 2, hCm: 1, count: 8 }] },
  { key: 'builtinSchool', parts: [{ label: '3×4', wCm: 3, hCm: 4, count: 6 }] },
  { key: 'builtinWallet', parts: [{ label: '2×3', wCm: 2, hCm: 3, count: 8 }] },
  { key: 'builtin4R', parts: [{ label: '4×6', wCm: 4, hCm: 6, count: 6 }] },
  // Full-page presets are sized for A4 with 10 mm margins and 2 mm gaps.
  // 3x4: 6 per row (6x30 + 5x2 = 190 mm) by 6 rows (6x40 + 5x2 = 250 mm).
  { key: 'builtinFull34', parts: [{ label: '3×4', wCm: 3, hCm: 4, count: 36 }] },
  // 4x6: 4 per row by 4 rows (4x60 + 3x2 = 246 mm of 277 mm usable).
  { key: 'builtinFull46', parts: [{ label: '4×6', wCm: 4, hCm: 6, count: 16 }] },
  // Mixed: 4x6 x8 (122 mm) + 3x4 x12 (82 mm) + 2x3 x16 (62 mm) + gaps = 270 mm.
  { key: 'builtinFullId', parts: [{ label: '4×6', wCm: 4, hCm: 6, count: 8 }, { label: '3×4', wCm: 3, hCm: 4, count: 12 }, { label: '2×3', wCm: 2, hCm: 3, count: 16 }] },
];

/**
 * Draw the source rectangle implied by a size's crop into a tw×th canvas.
 * Cover-fit at zoom=1, panned by fx/fy (0..1 over the overflow), optional flip.
 */
/** Convert an already drawn canvas to greyscale in place. */
function applyGrayscale(ctx: CanvasRenderingContext2D, tw: number, th: number): void {
  const hasFilter = typeof (ctx as unknown as { filter?: unknown }).filter === 'string';
  if (hasFilter) {
    ctx.save();
    ctx.filter = 'grayscale(1)';
    ctx.drawImage(ctx.canvas, 0, 0);
    ctx.restore();
    return;
  }
  const imageData = ctx.getImageData(0, 0, tw, th);
  const px = imageData.data;
  for (let i = 0; i < px.length; i += 4) {
    const lum = Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
    px[i] = lum;
    px[i + 1] = lum;
    px[i + 2] = lum;
  }
  ctx.putImageData(imageData, 0, 0);
}

/**
 * Build the full transformed photo: rotation and flip only, no cropping.
 * Per-size crop boxes are applied on top of this at draw time. The result
 * is capped at 2400 px on its long side to keep drag previews responsive,
 * unless a larger cap is passed for full resolution exports.
 */
function makeFullCanvas(img: HTMLImageElement, rotation: RotationDeg, flip: boolean, capPx = 2400): HTMLCanvasElement {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const cap = Math.min(1, capPx / Math.max(iw, ih));
  const sw = Math.max(1, Math.round(iw * cap));
  const sh = Math.max(1, Math.round(ih * cap));
  const rotated = rotation === 90 || rotation === 270;
  const rotW = rotated ? sh : sw;
  const rotH = rotated ? sw : sh;
  const rotCanvas = document.createElement('canvas');
  rotCanvas.width = rotW;
  rotCanvas.height = rotH;
  const rctx = rotCanvas.getContext('2d');
  if (!rctx) return rotCanvas;
  rctx.translate(rotW / 2, rotH / 2);
  rctx.rotate((rotation * Math.PI) / 180);
  if (flip) rctx.scale(-1, 1);
  rctx.drawImage(img, -sw / 2, -sh / 2, sw, sh);
  return rotCanvas;
}

/**
 * Draw the crop box into a tile, cover-fit and centred. When the crop
 * ratio matches the tile size the box fills the tile exactly. Otherwise
 * the box is zoomed until it covers the tile and the overflow is cropped
 * equally from both sides, so there are no gaps and no distortion.
 */
function drawBoxToCanvas(
  ctx: CanvasRenderingContext2D,
  full: HTMLCanvasElement,
  box: ResolvedBox,
  backgroundColor: string,
  tw: number,
  th: number,
  grayscale = false,
): void {
  const fw = full.width;
  const fh = full.height;
  const sw = Math.max(1, box.wFrac * fw);
  const sh = Math.max(1, box.hFrac * fh);
  const sx = clampNum((box.cx - box.wFrac / 2) * fw, 0, Math.max(0, fw - sw), 0);
  const sy = clampNum((box.cy - box.hFrac / 2) * fh, 0, Math.max(0, fh - sh), 0);
  ctx.clearRect(0, 0, tw, th);
  // The photo fill always applies. The white paper toggle only affects
  // the surrounding sheet, never the photos themselves (Phase 59).
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, tw, th);
  const srcAspect = sw / Math.max(1, sh);
  const dstAspect = tw / Math.max(1, th);
  let csx = sx;
  let csy = sy;
  let csw = sw;
  let csh = sh;
  if (srcAspect > dstAspect) {
    csw = Math.max(1, sh * dstAspect);
    csx = sx + (sw - csw) / 2;
  } else if (srcAspect < dstAspect) {
    csh = Math.max(1, sw / dstAspect);
    csy = sy + (sh - csh) / 2;
  }
  ctx.drawImage(full, csx, csy, csw, csh, 0, 0, tw, th);
  if (grayscale) applyGrayscale(ctx, tw, th);
}

/* ---------------- NumberField: text while editing, commits clamped ---------------- */

interface NumberFieldProps {
  id?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  className?: string;
  ariaLabel?: string;
  onCommit: (value: number) => void;
}

function NumberField({ id, value, min, max, step = 1, className, ariaLabel, onCommit }: NumberFieldProps) {
  const [text, setText] = useState(() => String(value));
  const focusedRef = useRef(false);
  useEffect(() => {
    if (!focusedRef.current) setText(String(value));
  }, [value]);
  const commit = (raw: string, clamp: boolean) => {
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    onCommit(clamp ? Math.min(max, Math.max(min, n)) : n);
  };
  return (
    <input
      id={id}
      type="number"
      className={className}
      aria-label={ariaLabel}
      min={min}
      max={max}
      step={step}
      value={text}
      onFocus={() => { focusedRef.current = true; }}
      onChange={(e) => {
        setText(e.target.value);
        commit(e.target.value, false);
      }}
      onBlur={(e) => {
        focusedRef.current = false;
        const n = Number(e.target.value);
        if (Number.isFinite(n)) {
          const clamped = Math.min(max, Math.max(min, n));
          setText(String(clamped));
          onCommit(clamped);
        } else {
          setText(String(value));
        }
      }}
    />
  );
}

/* The loaded photo is kept in IndexedDB on this device only, so an
   accidental exit or reload on mobile does not lose it. It is never
   uploaded. A newly loaded photo replaces the saved one. */
const PHOTO_DB = 'photoSheetMakerPhoto';
function openPhotoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(PHOTO_DB, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('photo');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function savePhotoToDb(blob: Blob, name: string): Promise<void> {
  try {
    const db = await openPhotoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('photo', 'readwrite');
      tx.objectStore('photo').put({ blob, name }, 'current');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch { /* storage unavailable, photo still works this session */ }
}
async function loadPhotoFromDb(): Promise<{ blob: Blob; name: string } | null> {
  try {
    const db = await openPhotoDb();
    const rec = await new Promise<{ blob: Blob; name: string } | null>((resolve, reject) => {
      const tx = db.transaction('photo', 'readonly');
      const req = tx.objectStore('photo').get('current');
      req.onsuccess = () => resolve((req.result as { blob: Blob; name: string } | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rec?.blob ? rec : null;
  } catch { return null; }
}

/** Pending confirmation for overwriting or deleting one saved preset. */
type PresetConfirmAction =
  | { kind: 'save'; name: string; snapshot: UserPresetSize[] }
  | { kind: 'delete'; name: string };

/* ---------------------------------- App ---------------------------------- */

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadInitialSettings);
  const [loadedImage, setLoadedImage] = useState<LoadedImage | null>(null);
  const [notice, setNotice] = useState<string>('');
  const [presetName, setPresetName] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedCropSizeId] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [busyExport, setBusyExport] = useState(false);
  // Hi-resolution tile images swapped in only while printing (Phase 77).
  const [printUrls, setPrintUrls] = useState<Map<string, string> | null>(null);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [presetConfirm, setPresetConfirm] = useState<PresetConfirmAction | null>(null);
  const busy = busyExport;
  // True while a crop drag, pinch, or zoom slider drag is running. Tile
  // previews stay frozen until it ends so dragging does not re-encode every
  // tile image on each pointer move.
  const [draggingCrop, setDraggingCrop] = useState(false);
  const [sheetSection, setSheetSection] = useState<'photo' | 'paper' | 'sizes' | 'other'>('photo');
  // Starts at 0 until measured, so the unscaled page width cannot blow
  // out the layout viewport on the first paint (seen on mobile).
  const [previewScale, setPreviewScale] = useState(0);
  const [vpSize, setVpSize] = useState({ w: 0, h: 0 });

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const loadedRef = useRef(loadedImage);
  loadedRef.current = loadedImage;
  const imageUrlRef = useRef<string | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraSessionRef = useRef(0);
  const cameraVideoRef = useRef<HTMLVideoElement>(null);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const presetImportRef = useRef<HTMLInputElement>(null);
  const cropViewportRef = useRef<HTMLDivElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const edgeDragRef = useRef<{
    mode: 'move' | 'resize'; target: string; startX: number; startY: number;
    startBox: ResolvedBox; photo: { ox: number; oy: number; dw: number; dh: number };
  } | null>(null);
  const pinchRef = useRef<{ dist: number; w: number; h: number } | null>(null);
  const sidebarDragRef = useRef<{ startX: number; startW: number } | null>(null);
  const previewPointersRef = useRef(new Map<number, { x: number; y: number }>());
  const previewPinchRef = useRef<{ dist: number; zoom: number } | null>(null);

  const {
    lang, paperPreset, orientation, colorMode, sidebarWidth, previewZoom,
    customWMM, customHMM, marginMM, gapMM,
    guides, gapGuides, optimizePacking, whiteBg, exportResolution, backgroundColor, backgroundMode, sizes, userPresets, crop: globalCrop,
  } = settings;

  const t = useCallback((key: StringKey, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);

  const update = useCallback((partial: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...partial }));
  }, []);

  /* Opening the mobile sheet pushes a history entry, so the system
     back button closes the sheet instead of leaving the app. Closing
     through the UI consumes that entry with history.back(), which
     lands in the popstate handler below. */
  const sheetHistoryRef = useRef(false);
  const closeSheet = useCallback(() => {
    if (sheetHistoryRef.current) {
      window.history.back();
    } else {
      setSheetOpen(false);
    }
  }, []);

  useEffect(() => {
    const onPop = () => {
      if (!sheetHistoryRef.current) return;
      sheetHistoryRef.current = false;
      setSheetOpen(false);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  /** Mobile bottom nav: open the sheet for a section, or close it if that section is already open. */
  const openSheetSection = useCallback((section: 'photo' | 'paper' | 'sizes' | 'other', sectionId: string) => {
    if (sheetOpen && sheetSection === section) {
      closeSheet();
      return;
    }
    if (!sheetHistoryRef.current) {
      try {
        window.history.pushState({ sheet: true }, '');
        sheetHistoryRef.current = true;
      } catch { /* history unavailable, sheet still toggles in page */ }
    }
    setSheetSection(section);
    setSheetOpen(true);
    window.setTimeout(() => {
      const target = document.getElementById(sectionId);
      const panel = document.getElementById('controlsPanel');
      if (target && panel) {
        panel.scrollTo({ top: Math.max(0, target.offsetTop - panel.offsetTop - 8), behavior: 'smooth' });
      }
    }, 80);
  }, [sheetOpen, sheetSection, closeSheet]);

  /* persistence (debounced) + document lang/title */
  useEffect(() => {
    const id = window.setTimeout(() => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* unavailable */ }
    }, 150);
    return () => window.clearTimeout(id);
  }, [settings]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('appTitle');
  }, [lang, t]);

  /* On mobile browsers, nudge the page down 1px shortly after load so the
     browser URL bar minimizes. The app shell is fixed-height, so the page
     has exactly 1px of scroll room from a body padding rule. */
  useEffect(() => {
    if (!window.matchMedia('(max-width: 900px)').matches) return;
    const id = window.setTimeout(() => window.scrollTo(0, 1), 350);
    return () => window.clearTimeout(id);
  }, []);

  /* derived paper dims + layout (orientation swaps width/height) */
  const dims = useMemo(() => {
    const base =
      paperPreset === 'Custom'
        ? {
            wMM: clampNum(customWMM, 30, 1000, 100),
            hMM: clampNum(customHMM, 30, 1000, 150),
          }
        : (PAPER_PRESETS[paperPreset] ?? PAPER_PRESETS.A4);
    return orientation === 'landscape' ? { wMM: base.hMM, hMM: base.wMM } : base;
  }, [paperPreset, customWMM, customHMM, orientation]);

  const layout: LayoutResult = useMemo(
    () =>
      computeLayout({
        paperWMM: dims.wMM,
        paperHMM: dims.hMM,
        marginMM,
        gapMM,
        packMode: optimizePacking ? 'optimized' : 'grouped',
        sizes: sizes.map((s) => ({ id: s.id, wMM: s.wCm * 10, hMM: s.hCm * 10, count: s.count })),
      }),
    [dims, marginMM, gapMM, optimizePacking, sizes],
  );

  const gapGuideSegments = useMemo(
    () => (gapGuides ? computeGapGuides(layout.items, gapMM) : []),
    [gapGuides, layout.items, gapMM],
  );

  const sizeById = useMemo(() => {
    const m = new Map<string, PhotoSize>();
    sizes.forEach((s) => m.set(s.id, s));
    return m;
  }, [sizes]);

  const updateCrop = useCallback((partial: Partial<Omit<CropState, 'boxes'>>) => {
    setSettings((s) => ({ ...s, crop: { ...s.crop, ...partial } }));
  }, []);

  /* Full transformed photo (rotation and flip only). Crop boxes overlay it. */
  const fullCanvas = useMemo<HTMLCanvasElement | null>(() => {
    if (!loadedImage) return null;
    return makeFullCanvas(loadedImage.img, globalCrop.rotation, globalCrop.flip);
  }, [loadedImage, globalCrop.rotation, globalCrop.flip]);

  // PNG keeps transparency, so the editor shows the chosen background
  // behind a cutout photo instead of JPEG black.
  const fullUrl = useMemo(
    () => (fullCanvas ? fullCanvas.toDataURL('image/png') : null),
    [fullCanvas],
  );

  // With no photo sizes the crop still edits the shared box under a pseudo
  // size, so cropping works before any size is added.
  const selectedSize: PhotoSize =
    sizes.find((s) => s.id === selectedCropSizeId) ??
    sizes[0] ?? { id: SHARED_CROP_ID, wCm: 3, hCm: 4, count: 0 };
  const selectedBox: ResolvedBox | null =
    fullCanvas
      ? resolveBox(selectedSize, globalCrop, fullCanvas.width, fullCanvas.height)
      : null;

  // Crop ratio dropdown options. Native (the default) and Free come first,
  // then the fixed ratios, then every photo size ratio not already listed.
  const cropRatioOptions = (() => {
    const opts: Array<{ value: string; label: string; aspect: number | null }> = [
      { value: 'native', label: t('ratioNative'), aspect: null },
      { value: 'free', label: t('ratioFree'), aspect: null },
      { value: '34', label: '3:4', aspect: 3 / 4 },
      { value: '43', label: '4:3', aspect: 4 / 3 },
    ];
    const seen = new Set(['3:4', '4:3']);
    for (const sz of sizes) {
      const label = ratioFractionLabel(sz.wCm, sz.hCm);
      if (seen.has(label)) continue;
      seen.add(label);
      opts.push({ value: `custom:${sz.wCm / sz.hCm}`, label, aspect: sz.wCm / sz.hCm });
    }
    return opts;
  })();

  const cropRatioValue = (() => {
    if (!selectedBox) return 'native';
    const r = selectedBox.ratio;
    if (r === 'free' || r === 'native' || r === '34' || r === '43') return r;
    const found = cropRatioOptions.find(
      (o) => o.aspect !== null && Math.abs(o.aspect - selectedBox.aspect) < 1e-9,
    );
    return found ? found.value : `custom:${selectedBox.aspect}`;
  })();

  // One shared crop box mirrored onto every size. The stored record stays
  // per size so rendering is unchanged, but every edit writes the same
  // fractions and ratio mode to all sizes.
  const updateBox = useCallback(
    (partial: { cx?: number; cy?: number; wFrac?: number; hFrac?: number; ratio?: CropRatioMode; aspect?: number }) => {
      setSettings((s) => {
        const boxes: CropState['boxes'] = {};
        const targets: PhotoSize[] = s.sizes.length
          ? s.sizes
          : [{ id: SHARED_CROP_ID, wCm: 3, hCm: 4, count: 0 }];
        for (const size of targets) {
          const prev = s.crop.boxes[size.id];
          if (!fullCanvas) {
            // No photo yet. Keep only the ratio choice so it applies on load.
            boxes[size.id] = {
              cx: prev?.cx ?? 0.5,
              cy: prev?.cy ?? 0.5,
              wFrac: prev?.wFrac ?? 1,
              hFrac: prev?.hFrac,
              ratio: partial.ratio ?? prev?.ratio ?? 'native',
              aspect: partial.aspect ?? prev?.aspect,
            };
            continue;
          }
          const cur = resolveBox(size, s.crop, fullCanvas.width, fullCanvas.height);
          const stored = {
            cx: partial.cx ?? cur.cx,
            cy: partial.cy ?? cur.cy,
            wFrac: partial.wFrac ?? cur.wFrac,
            hFrac: partial.hFrac ?? prev?.hFrac ?? cur.hFrac,
            ratio: partial.ratio ?? prev?.ratio ?? cur.ratio,
            aspect: partial.aspect ?? prev?.aspect,
          };
          const resolved = resolveBox(
            size,
            { ...s.crop, boxes: { ...s.crop.boxes, [size.id]: stored } },
            fullCanvas.width,
            fullCanvas.height,
          );
          boxes[size.id] = {
            cx: resolved.cx, cy: resolved.cy, wFrac: resolved.wFrac,
            hFrac: resolved.hFrac, ratio: resolved.ratio, aspect: stored.aspect,
          };
        }
        return { ...s, crop: { ...s.crop, boxes } };
      });
    },
    [fullCanvas],
  );

  const setCropRatio = useCallback(
    (ratio: CropRatioMode, aspect?: number) => {
      updateBox({ ratio, aspect });
    },
    [updateBox],
  );

  /** Zoom slider: set the selected box width from a zoom factor and scale every other box by the same ratio. */
  const applyZoom = useCallback(
    (targetZoom: number) => {
      if (!fullCanvas || !selectedSize || !selectedBox) return;
      const fitW = fitWidthFraction(fullCanvas.width, fullCanvas.height, selectedBox.aspect);
      const newW = clampNum(fitW / clampNum(targetZoom, 1, 4, 1), 0.02, fitW, fitW);
      const oldW = selectedBox.wFrac;
      if (oldW <= 0) return;
      const ratio = newW / oldW;
      setSettings((s) => {
        const boxes = { ...s.crop.boxes };
        const targets: PhotoSize[] = s.sizes.length
          ? s.sizes
          : [{ id: SHARED_CROP_ID, wCm: 3, hCm: 4, count: 0 }];
        for (const size of targets) {
          const cur = resolveBox(size, s.crop, fullCanvas.width, fullCanvas.height);
          const maxW = cur.ratio === 'free' ? 1 : fitWidthFraction(fullCanvas.width, fullCanvas.height, cur.aspect);
          const scaled = resolveBox(
            size,
            {
              ...s.crop,
              boxes: {
                [size.id]: {
                  cx: cur.cx, cy: cur.cy,
                  wFrac: clampNum(cur.wFrac * ratio, 0.02, maxW, maxW),
                  hFrac: clampNum(cur.hFrac * ratio, 0.02, 1, 1),
                  ratio: cur.ratio,
                  aspect: s.crop.boxes[size.id]?.aspect,
                },
              },
            },
            fullCanvas.width,
            fullCanvas.height,
          );
          boxes[size.id] = {
            cx: scaled.cx, cy: scaled.cy, wFrac: scaled.wFrac, hFrac: scaled.hFrac, ratio: scaled.ratio,
            aspect: s.crop.boxes[size.id]?.aspect,
          };
        }
        return { ...s, crop: { ...s.crop, boxes } };
      });
    },
    [fullCanvas, selectedSize, selectedBox],
  );

  const zoomValue =
    fullCanvas && selectedSize && selectedBox
      ? clampNum(
          fitWidthFraction(fullCanvas.width, fullCanvas.height, selectedBox.aspect) /
            selectedBox.wFrac,
          1, 4, 1,
        )
      : 1;

  /* preview crops per size (data URLs for <img> tiles) */
  const previewCacheRef = useRef<Map<string, string>>(new Map());
  const previewUrls = useMemo(() => {
    if (draggingCrop) return previewCacheRef.current;
    const map = new Map<string, string>();
    if (!fullCanvas) return map;
    for (const size of sizes) {
      const pxW = 600;
      const pxH = Math.max(1, Math.round((pxW * size.hCm) / size.wCm));
      const canvas = document.createElement('canvas');
      canvas.width = pxW;
      canvas.height = pxH;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      const box = resolveBox(size, globalCrop, fullCanvas.width, fullCanvas.height);
      drawBoxToCanvas(ctx, fullCanvas, box, backgroundColor, pxW, pxH, colorMode === 'grayscale');
      map.set(size.id, canvas.toDataURL('image/jpeg', 0.88));
    }
    previewCacheRef.current = map;
    return map;
  }, [fullCanvas, sizes, globalCrop, backgroundColor, colorMode, draggingCrop]);

  /* dynamic @page size for exact-mm printing */
  useEffect(() => {
    let styleEl = document.getElementById('dynPageStyle') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'dynPageStyle';
      document.head.appendChild(styleEl);
    }
    // Page size in reference px rather than mm. Some Android print engines
    // miscalculate mm units, which shifts the whole page box. 96 px per inch
    // is physically identical to the mm size in spec compliant engines.
    const wPx = ((dims.wMM * 96) / 25.4).toFixed(2);
    const hPx = ((dims.hMM * 96) / 25.4).toFixed(2);
    styleEl.textContent = `@page { size: ${wPx}px ${hPx}px; margin: 0; }`;
  }, [dims]);

  /**
   * Some Android print engines miscalculate CSS mm units. For HTML
   * printing, convert page and tile dimensions from mm to reference px
   * (96 per inch, physically identical) right before printing and put the
   * mm values back afterwards. Screen layout is untouched.
   */
  useEffect(() => {
    const saved = new Map<HTMLElement, string>();
    const props = ['width', 'height', 'left', 'top'] as const;
    const convert = () => {
      const els: HTMLElement[] = [];
      if (pageRef.current) els.push(pageRef.current);
      document.querySelectorAll<HTMLElement>('.tile').forEach((el) => els.push(el));
      els.forEach((el) => {
        const original = props.map((p) => el.style.getPropertyValue(p)).join('|');
        saved.set(el, original);
        props.forEach((p) => {
          const v = el.style.getPropertyValue(p);
          if (v.endsWith('mm')) {
            el.style.setProperty(p, `${(parseFloat(v) * 96) / 25.4}px`);
          }
        });
      });
    };
    const restore = () => {
      saved.forEach((original, el) => {
        original.split('|').forEach((v, i) => el.style.setProperty(props[i], v));
      });
      saved.clear();
    };
    window.addEventListener('beforeprint', convert);
    window.addEventListener('afterprint', restore);
    const clearPrintUrls = () => setPrintUrls(null);
    window.addEventListener('afterprint', clearPrintUrls);
    return () => {
      window.removeEventListener('beforeprint', convert);
      window.removeEventListener('afterprint', restore);
      window.removeEventListener('afterprint', clearPrintUrls);
    };
  }, []);

  /* preview scaling: page stays in real mm, wrapper scales it to fit.
     The whole sheet is fitted into the workspace (width and height) so
     the paper stays put, on desktop and on mobile alike. */
  const computePreviewScale = useCallback((): number | null => {
    const scroll = previewScrollRef.current;
    const page = pageRef.current;
    if (!scroll || !page) return null;
    const pageW = page.offsetWidth;
    const pageH = page.offsetHeight;
    if (!pageW || !pageH) return null;
    let scale: number;
    // Reserve the bracket gutter on both sides. The workspace centres
    // the paper, so the slack splits to both sides and the left half
    // must still fit the bracket and its label. A margin on the scaler
    // instead made the centred grid item overflow and snap to the left
    // (Phase 56 fix). Mobile already subtracts 48px of general slack
    // below, so it only needs the single gutter reserved.
    const bracketReservePx = layout.totalCopies > 0 ? (window.innerWidth <= 900 ? 48 : 96) : 0;
    if (window.innerWidth <= 900) {
      // Derive available space from the viewport and toolbar height, not
      // from the scroll container. The container can grow with the scaler
      // on mobile, which would feed back into the measurement.
      const toolbarH = scroll.parentElement?.querySelector('.toolbar')?.clientHeight ?? 80;
      const availW = window.innerWidth - 48 - bracketReservePx;
      const availH = window.innerHeight - toolbarH - 64 - 64;
      if (availW <= 0) return null;
      scale = availW / pageW;
      if (availH > 0) scale = Math.min(scale, availH / pageH);
    } else {
      const availW = scroll.clientWidth - 36 - bracketReservePx; // padding + scrollbar slack + bracket gutter
      if (availW <= 0) return null;
      scale = availW / pageW;
      const availH = scroll.clientHeight - 36;
      if (availH > 0) scale = Math.min(scale, availH / pageH);
    }
    return scale * previewZoom;
  }, [previewZoom, layout.totalCopies]);

  useLayoutEffect(() => {
    const next = computePreviewScale();
    if (next) setPreviewScale((prev) => (Math.abs(prev - next) > 0.001 ? next : prev));
  });

  useEffect(() => {
    const scroll = previewScrollRef.current;
    if (!scroll) return;
    const ro = new ResizeObserver(() => {
      const next = computePreviewScale();
      if (next) setPreviewScale((prev) => (Math.abs(prev - next) > 0.001 ? next : prev));
    });
    ro.observe(scroll);
    return () => ro.disconnect();
  }, [computePreviewScale]);

  /* crop viewport measurement */
  useEffect(() => {
    const vp = cropViewportRef.current;
    if (!vp) return;
    const ro = new ResizeObserver(() => {
      setVpSize({ w: vp.clientWidth, h: vp.clientHeight });
    });
    ro.observe(vp);
    return () => ro.disconnect();
  }, []);

  /**
   * Set preview zoom while keeping the focal point steady in the viewport.
   * Content size scales linearly with previewZoom, so scroll positions
   * scale by the same ratio around the focal client point.
   */
  const zoomPreviewAt = useCallback((nextZoom: number, clientX?: number, clientY?: number) => {
    const clamped = clampNum(nextZoom, 0.25, 4, 1);
    const scroll = previewScrollRef.current;
    const current = settingsRef.current.previewZoom;
    if (!scroll || clientX === undefined || clientY === undefined || current === clamped) {
      update({ previewZoom: clamped });
      return;
    }
    const rect = scroll.getBoundingClientRect();
    const fx = clientX - rect.left;
    const fy = clientY - rect.top;
    const ratio = clamped / current;
    const nextLeft = (scroll.scrollLeft + fx) * ratio - fx;
    const nextTop = (scroll.scrollTop + fy) * ratio - fy;
    update({ previewZoom: clamped });
    requestAnimationFrame(() => {
      scroll.scrollLeft = nextLeft;
      scroll.scrollTop = nextTop;
    });
  }, [update]);

  /* trackpad pinch arrives as ctrl+wheel in Chrome/Edge */
  useEffect(() => {
    const scroll = previewScrollRef.current;
    if (!scroll) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const z = settingsRef.current.previewZoom;
      zoomPreviewAt(z * Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
    };
    scroll.addEventListener('wheel', onWheel, { passive: false });
    return () => scroll.removeEventListener('wheel', onWheel);
  }, [zoomPreviewAt]);

  /* touchscreen pinch on the paper workspace (two pointers) */
  const onPreviewPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
    previewPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (previewPointersRef.current.size === 2) {
      const pts = [...previewPointersRef.current.values()];
      previewPinchRef.current = {
        dist: Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)),
        zoom: settingsRef.current.previewZoom,
      };
    }
  };
  const onPreviewPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!previewPointersRef.current.has(e.pointerId)) return;
    previewPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pinch = previewPinchRef.current;
    if (previewPointersRef.current.size === 2 && pinch) {
      const pts = [...previewPointersRef.current.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      zoomPreviewAt(pinch.zoom * (dist / pinch.dist), midX, midY);
    }
  };
  const onPreviewPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    previewPointersRef.current.delete(e.pointerId);
    if (previewPointersRef.current.size < 2) previewPinchRef.current = null;
  };

  /* wheel zoom on crop viewport resizes the crop box (needs non-passive listener) */
  useEffect(() => {
    const vp = cropViewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      if (!fullCanvas || !selectedSize || !selectedBox) return;
      e.preventDefault();
      updateBox({
        wFrac: selectedBox.wFrac * Math.exp(e.deltaY * 0.0012),
      });
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [fullCanvas, selectedSize, selectedBox, updateBox]);

  /* ---------------- image loading ---------------- */

  const loadImageFile = useCallback((file: Blob | null, name?: string, persist = true) => {
    if (!file) return;
    const displayName = name ?? (file instanceof File ? file.name : '');
    if (!/^image\//.test(file.type || '')) {
      setNotice(translate(settingsRef.current.lang, 'notAnImage'));
      return;
    }
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    const url = URL.createObjectURL(file);
    imageUrlRef.current = url;
    const img = new Image();
    img.onload = () => {
      if (persist) void savePhotoToDb(file, displayName);
      setLoadedImage({ img, url, name: displayName });
      setNotice(
        translate(settingsRef.current.lang, 'photoLoaded', {
          name: displayName || 'image',
          w: img.naturalWidth,
          h: img.naturalHeight,
        }),
      );
    };
    img.onerror = () => setNotice(translate(settingsRef.current.lang, 'notAnImage'));
    img.src = url;
  }, []);

  /* In-app camera capture. The file input capture attribute alone often
     just opens the regular picker on Android, so Take Photo opens a real
     camera view and falls back to the capture input only when the camera
     is unavailable or permission is denied. */
  const closeCamera = useCallback(() => {
    cameraSessionRef.current += 1;
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    setCameraOpen(false);
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const startCamera = useCallback(async (facing: 'environment' | 'user') => {
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click();
      return;
    }
    const session = ++cameraSessionRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1920 } },
        audio: false,
      });
      if (session !== cameraSessionRef.current) {
        // Superseded by a close or a newer start while awaiting the camera.
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      cameraStreamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      const caps = track?.getCapabilities() as unknown as { torch?: boolean } | undefined;
      setTorchSupported(!!caps?.torch);
      setTorchOn(false);
      setCameraFacing(facing);
      setCameraOpen(true);
      const video = cameraVideoRef.current;
      if (video && video.srcObject !== stream) {
        video.srcObject = stream;
        void video.play().catch(() => undefined);
      }
    } catch {
      if (session === cameraSessionRef.current) {
        cameraInputRef.current?.click();
      }
    }
  }, []);

  const openCamera = useCallback(() => {
    if (prefersNativeCamera()) {
      // System camera app via the capture file input. This is the only web
      // mechanism that both launches the phone camera app (with its flash
      // controls) and returns the photo to the page.
      cameraInputRef.current?.click();
      return;
    }
    void startCamera('environment');
  }, [startCamera]);

  const switchCamera = useCallback(async () => {
    const next = cameraFacing === 'environment' ? 'user' : 'environment';
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    await startCamera(next);
  }, [cameraFacing, startCamera]);

  const toggleTorch = useCallback(async () => {
    const track = cameraStreamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next }],
      } as unknown as MediaTrackConstraints);
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  }, [torchOn]);

  useEffect(() => {
    if (!cameraOpen) return;
    const video = cameraVideoRef.current;
    if (video && cameraStreamRef.current && video.srcObject !== cameraStreamRef.current) {
      video.srcObject = cameraStreamRef.current;
      void video.play().catch(() => undefined);
    }
  }, [cameraOpen]);

  useEffect(() => {
    if (!presetConfirm) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPresetConfirm(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presetConfirm]);

  const captureFromCamera = useCallback(() => {
    const video = cameraVideoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (blob) loadImageFile(blob, 'camera-photo.jpg');
      closeCamera();
    }, 'image/jpeg', 0.92);
  }, [closeCamera, loadImageFile]);

  const loadRef = useRef(loadImageFile);
  loadRef.current = loadImageFile;

  /* Restore the photo saved on this device, if any, so leaving and
     reopening the app does not clear the images. */
  useEffect(() => {
    let cancelled = false;
    void loadPhotoFromDb().then((rec) => {
      if (!cancelled && rec) loadImageFile(rec.blob, rec.name, false);
    });
    return () => { cancelled = true; };
  }, [loadImageFile]);

  /* drop anywhere on the window too */
  useEffect(() => {
    const prevent = (e: DragEvent) => e.preventDefault();
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      const target = e.target as HTMLElement | null;
      if (target && cropViewportRef.current?.contains(target)) return;
      const f = e.dataTransfer?.files?.[0];
      if (f) loadRef.current(f);
    };
    window.addEventListener('dragover', prevent);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', prevent);
      window.removeEventListener('drop', onDrop);
    };
  }, []);

  /* Paste an image with Ctrl+V. Pastes into text inputs keep their
     normal text behaviour. Browsers that expose the pasted image as a
     file on the event load it directly. There is no paste panel or
     editable sink, so nothing is focused and no keyboard is opened. */
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;

      let imageFile: File | null = null;
      const data = e.clipboardData;
      if (data) {
        for (const item of Array.from(data.items || [])) {
          if (!item.type.startsWith('image/')) continue;
          const file = item.getAsFile();
          if (file) {
            imageFile = file.type ? file : new File([file], file.name || 'pasted.png', { type: item.type });
            break;
          }
        }
        if (!imageFile) {
          for (const file of Array.from(data.files || [])) {
            if (/^image\//.test(file.type || '') || /\.(png|jpe?g|gif|webp|bmp|avif)$/i.test(file.name || '')) {
              imageFile = file.type ? file : new File([file], file.name || 'pasted.png', { type: 'image/png' });
              break;
            }
          }
        }
      }
      if (imageFile) {
        e.preventDefault();
        loadRef.current(imageFile, imageFile.name || 'pasted.png');
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  /* Paste photo button. One tap tries the async clipboard read and
     loads an advertised image directly. Reading never writes to the
     clipboard. When the read is unavailable, refused, or finds no
     image, the no image notice is shown and nothing opens. Firefox
     for Android only exposes PNG through this API, so copied JPEG
     photos fail here and the user chooses the file instead. */
  const pasteFromClipboard = useCallback(async () => {
    if (navigator.clipboard?.read) {
      try {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          for (const type of item.types) {
            if (!type.startsWith('image/')) continue;
            try {
              const blob = await item.getType(type);
              if (blob && blob.size > 0) {
                const typed = /^image\//.test(blob.type || '') ? blob : new Blob([blob], { type });
                loadImageFile(typed, type === 'image/png' ? 'pasted.png' : 'pasted.jpg');
                return;
              }
            } catch { /* try the next advertised type */ }
          }
        }
      } catch { /* fall through to the no image notice below */ }
    }
    setNotice(translate(settingsRef.current.lang, 'pasteEmpty'));
  }, [loadImageFile]);

  const makeSamplePhoto = useCallback(() => {
    const c = document.createElement('canvas');
    c.width = 1200;
    c.height = 1600;
    const x = c.getContext('2d');
    if (!x) return;
    const sky = x.createLinearGradient(0, 0, 0, 1600);
    sky.addColorStop(0, '#7db3f2');
    sky.addColorStop(0.55, '#cfe8ff');
    sky.addColorStop(1, '#ffe9c9');
    x.fillStyle = sky;
    x.fillRect(0, 0, 1200, 1600);
    x.fillStyle = '#ffd94d';
    x.beginPath(); x.arc(880, 360, 130, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(255,217,77,.35)';
    x.beginPath(); x.arc(880, 360, 190, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(255,255,255,.9)';
    const clouds: Array<[number, number, number]> = [[260, 300, 150], [380, 260, 110], [180, 250, 90], [700, 560, 120], [820, 520, 85]];
    clouds.forEach(([cx, cy, r]) => {
      x.beginPath(); x.arc(cx, cy, r * 0.55, 0, Math.PI * 2); x.fill();
    });
    x.fillStyle = '#5b7fa6';
    x.beginPath();
    x.moveTo(0, 1050); x.lineTo(300, 700); x.lineTo(560, 980); x.lineTo(820, 760); x.lineTo(1200, 1080);
    x.lineTo(1200, 1600); x.lineTo(0, 1600); x.closePath(); x.fill();
    x.fillStyle = '#3f7d4e';
    x.beginPath();
    x.moveTo(0, 1250);
    x.quadraticCurveTo(400, 1080, 800, 1240);
    x.quadraticCurveTo(1050, 1340, 1200, 1280);
    x.lineTo(1200, 1600); x.lineTo(0, 1600); x.closePath(); x.fill();
    x.fillStyle = '#f2c29b';
    x.beginPath(); x.arc(600, 880, 150, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#26436b';
    x.beginPath(); x.ellipse(600, 1220, 260, 240, 0, Math.PI, Math.PI * 2); x.fill();
    x.fillStyle = '#16213a';
    x.beginPath(); x.arc(548, 865, 14, 0, Math.PI * 2); x.arc(652, 865, 14, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#16213a';
    x.lineWidth = 9;
    x.beginPath(); x.arc(600, 905, 62, 0.25 * Math.PI, 0.75 * Math.PI); x.stroke();
    c.toBlob((blob) => {
      if (blob) loadRef.current(blob, translate(settingsRef.current.lang, 'sampleName'));
    }, 'image/jpeg', 0.92);
  }, []);

  const onFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    loadImageFile(e.target.files?.[0] ?? null);
    e.target.value = '';
  };

  const onDropZoneDrop = (e: ReactDragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    loadImageFile(e.dataTransfer.files?.[0] ?? null);
  };

  /* ---------------- crop pointer interactions ---------------- */

  /** Displayed photo rect (contain) inside the fixed editor frame. */
  const photoRect = useCallback((): { ox: number; oy: number; dw: number; dh: number } | null => {
    if (!fullCanvas || vpSize.w <= 0 || vpSize.h <= 0) return null;
    const fit = Math.min(vpSize.w / fullCanvas.width, vpSize.h / fullCanvas.height);
    const dw = fullCanvas.width * fit;
    const dh = fullCanvas.height * fit;
    return { ox: (vpSize.w - dw) / 2, oy: (vpSize.h - dh) / 2, dw, dh };
  }, [fullCanvas, vpSize]);

  /* Two-finger pinch on the viewport resizes the crop box. */
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!fullCanvas || !selectedBox) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* synthetic or already released */ }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      setDraggingCrop(true);
      const pts = [...pointersRef.current.values()];
      pinchRef.current = {
        dist: Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)),
        w: selectedBox.wFrac,
        h: selectedBox.hFrac,
      };
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId) || !selectedSize || !selectedBox) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2 && pinchRef.current) {
      const pts = [...pointersRef.current.values()];
      const dist = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      updateBox({
        wFrac: (pinchRef.current.w * pinchRef.current.dist) / dist,
        hFrac: clampNum((pinchRef.current.h * pinchRef.current.dist) / dist, 0.02, 1, 1),
      });
    }
  };

  const endPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
      setDraggingCrop(false);
    }
  };

  /* Dragging inside the box moves it over the photo. Handles resize it. */
  const startCropDrag = (
    mode: 'move' | 'resize',
    target: string,
  ) => (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* synthetic or already released */ }
    const rect = photoRect();
    if (!rect || !selectedBox) return;
    // Drag math works in client coordinates, so shift the photo rect by the
    // viewport origin. The display rect alone is viewport relative.
    const vpRect = cropViewportRef.current?.getBoundingClientRect();
    const clientPhoto = vpRect
      ? { ...rect, ox: vpRect.x + rect.ox, oy: vpRect.y + rect.oy }
      : rect;
    edgeDragRef.current = {
      mode,
      target,
      startX: e.clientX,
      startY: e.clientY,
      startBox: { ...selectedBox },
      photo: clientPhoto,
    };
    setDraggingCrop(true);
  };

  const onCropDragMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = edgeDragRef.current;
    if (!drag || !selectedSize || !fullCanvas) return;
    const start = drag.startBox;
    const aspect = start.aspect;
    const fw = fullCanvas.width;
    const fh = fullCanvas.height;
    const fitW = fitWidthFraction(fw, fh, aspect);
    if (drag.mode === 'move') {
      updateBox({
        cx: start.cx + (e.clientX - drag.startX) / drag.photo.dw,
        cy: start.cy + (e.clientY - drag.startY) / drag.photo.dh,
      });
      return;
    }
    const px = (e.clientX - drag.photo.ox) / drag.photo.dw;
    const py = (e.clientY - drag.photo.oy) / drag.photo.dh;
    const leftF = start.cx - start.wFrac / 2;
    const rightF = start.cx + start.wFrac / 2;
    const topF = start.cy - start.hFrac / 2;
    const bottomF = start.cy + start.hFrac / 2;
    const t = drag.target;
    if (start.ratio === 'free') {
      // Freeform: each handle moves only its own edges.
      let wFrac = start.wFrac;
      let hFrac = start.hFrac;
      let cx = start.cx;
      let cy = start.cy;
      if (t === 'left' || t === 'tl' || t === 'bl') {
        wFrac = clampNum(rightF - px, 0.02, 1, 1);
        cx = rightF - wFrac / 2;
      } else if (t === 'right' || t === 'tr' || t === 'br') {
        wFrac = clampNum(px - leftF, 0.02, 1, 1);
        cx = leftF + wFrac / 2;
      }
      if (t === 'top' || t === 'tl' || t === 'tr') {
        hFrac = clampNum(bottomF - py, 0.02, 1, 1);
        cy = bottomF - hFrac / 2;
      } else if (t === 'bottom' || t === 'bl' || t === 'br') {
        hFrac = clampNum(py - topF, 0.02, 1, 1);
        cy = topF + hFrac / 2;
      }
      updateBox({ cx, cy, wFrac, hFrac });
      return;
    }
    let wFrac = start.wFrac;
    let cx = start.cx;
    let cy = start.cy;
    if (t === 'left' || t === 'tl' || t === 'bl') {
      wFrac = clampNum(rightF - px, 0.02, fitW, fitW);
      cx = rightF - wFrac / 2;
    } else if (t === 'right' || t === 'tr' || t === 'br') {
      wFrac = clampNum(px - leftF, 0.02, fitW, fitW);
      cx = leftF + wFrac / 2;
    } else if (t === 'top') {
      const hFrac = Math.max(0.02, bottomF - py);
      wFrac = clampNum((hFrac * fh * aspect) / fw, 0.02, fitW, fitW);
      cx = start.cx;
    } else if (t === 'bottom') {
      const hFrac = Math.max(0.02, py - topF);
      wFrac = clampNum((hFrac * fh * aspect) / fw, 0.02, fitW, fitW);
      cx = start.cx;
    }
    const hFrac = (wFrac * fw) / aspect / fh;
    if (t === 'top' || t === 'tl' || t === 'tr') {
      cy = bottomF - hFrac / 2;
    } else if (t === 'bottom' || t === 'bl' || t === 'br') {
      cy = topF + hFrac / 2;
    }
    updateBox({ cx, cy, wFrac });
  };

  const onCropDragEnd = () => {
    edgeDragRef.current = null;
    setDraggingCrop(false);
  };

  /* crop editor <img> geometry: full photo contained in the fixed frame */
  const displayRect = photoRect();
  let cropImgStyle: CSSProperties | undefined;
  if (displayRect) {
    cropImgStyle = {
      width: displayRect.dw,
      height: displayRect.dh,
      left: displayRect.ox,
      top: displayRect.oy,
      filter: colorMode === 'grayscale' ? 'grayscale(1)' : undefined,
    };
  }

  let cropBoxStyle: CSSProperties | undefined;
  if (displayRect && selectedBox) {
    cropBoxStyle = {
      left: displayRect.ox + (selectedBox.cx - selectedBox.wFrac / 2) * displayRect.dw,
      top: displayRect.oy + (selectedBox.cy - selectedBox.hFrac / 2) * displayRect.dh,
      width: selectedBox.wFrac * displayRect.dw,
      height: selectedBox.hFrac * displayRect.dh,
    };
  }

  const CROP_HANDLES = [
    { t: 'left', cls: 'handle-left' },
    { t: 'right', cls: 'handle-right' },
    { t: 'top', cls: 'handle-top' },
    { t: 'bottom', cls: 'handle-bottom' },
    { t: 'tl', cls: 'handle-tl' },
    { t: 'tr', cls: 'handle-tr' },
    { t: 'bl', cls: 'handle-bl' },
    { t: 'br', cls: 'handle-br' },
  ];

  /* ---------------- sizes ---------------- */

  const updateSize = (id: string, partial: Partial<PhotoSize>) => {
    setSettings((s) => ({
      ...s,
      sizes: s.sizes.map((x) => (x.id === id ? { ...x, ...partial } : x)),
    }));
  };

  const removeSize = (id: string) => {
    setSettings((s) => ({ ...s, sizes: s.sizes.filter((x) => x.id !== id) }));
  };

  const SIZE_PRESETS: Array<{ wCm: number; hCm: number }> = [
    { wCm: 2, hCm: 3 },
    { wCm: 3, hCm: 4 },
    { wCm: 4, hCm: 6 },
    { wCm: 3, hCm: 5 },
    { wCm: 2, hCm: 1 },
    { wCm: 4, hCm: 3 },
  ];

  /** Add a preset size in one click. If the size already exists, add one copy. */
  const addPresetSize = (wCm: number, hCm: number) => {
    const label = `${fmtCm(wCm)}×${fmtCm(hCm)}`;
    setSettings((s) => {
      const existing = s.sizes.find((x) => labelOf(x) === label);
      if (existing) {
        return {
          ...s,
          sizes: s.sizes.map((x) =>
            x.id === existing.id ? { ...x, count: clampInt(x.count + 1, 0, MAX_COUNT, 0) } : x,
          ),
        };
      }
      const created: PhotoSize = { id: uid(), wCm, hCm, count: 1 };
      const shared = sharedCropBox(s.crop);
      const boxes = shared ? { ...s.crop.boxes, [created.id]: { ...shared } } : s.crop.boxes;
      return { ...s, sizes: [...s.sizes, created], crop: { ...s.crop, boxes } };
    });
  };

  const addCustomSize = () => {
    const s: PhotoSize = { id: uid(), wCm: 3.5, hCm: 4.5, count: 1 };
    setSettings((prev) => {
      const shared = sharedCropBox(prev.crop);
      const boxes = shared ? { ...prev.crop.boxes, [s.id]: { ...shared } } : prev.crop.boxes;
      return { ...prev, sizes: [...prev.sizes, s], crop: { ...prev.crop, boxes } };
    });
    window.setTimeout(() => {
      document.querySelector<HTMLInputElement>(`.size-row[data-size-id="${s.id}"] .dim-w`)?.focus();
    }, 0);
  };

  /* ---------------- presets ---------------- */

  const applyPresetParts = (parts: BuiltinPreset['parts']) => {
    setSettings((s) => {
      const sizes = s.sizes.map((x) => ({ ...x, count: 0 }));
      for (const p of parts) {
        const existing = sizes.find((x) => labelOf(x) === p.label);
        if (existing) existing.count = clampInt(p.count, 0, MAX_COUNT, 0);
        else sizes.push({ id: uid(), wCm: p.wCm, hCm: p.hCm, count: clampInt(p.count, 0, MAX_COUNT, 0) });
      }
      const shared = sharedCropBox(s.crop);
      const boxes = { ...s.crop.boxes };
      if (shared) {
        for (const size of sizes) {
          if (!boxes[size.id]) boxes[size.id] = { ...shared };
        }
      }
      return { ...s, sizes, crop: { ...s.crop, boxes } };
    });
  };

  const describeParts = (parts: BuiltinPreset['parts']) =>
    parts.map((p) => `${p.label} ×${p.count}`).join(' + ');

  const saveUserPreset = () => {
    const name = presetName.trim();
    if (!name) return;
    const snapshot = sizes.map((s) => ({ wCm: s.wCm, hCm: s.hCm, count: s.count }));
    setSettings((s) => {
      const existing = s.userPresets.find((p) => p.name === name);
      const userPresets = existing
        ? s.userPresets.map((p) => (p.name === name ? { ...p, sizes: snapshot } : p))
        : [...s.userPresets, { name, sizes: snapshot }];
      return { ...s, userPresets };
    });
    setPresetName('');
    setNotice(t('presetSaved', { name }));
  };

  const applyUserPreset = (preset: UserPreset) => {
    // The photo crop is global now, so applying a size preset keeps it.
    setSettings((s) => {
      const sizes = preset.sizes.map((x) => ({ id: uid(), wCm: x.wCm, hCm: x.hCm, count: x.count }));
      const shared = sharedCropBox(s.crop);
      const boxes = { ...s.crop.boxes };
      if (shared) {
        for (const size of sizes) boxes[size.id] = { ...shared };
      }
      return { ...s, sizes, crop: { ...s.crop, boxes } };
    });
  };

  const saveCurrentSizesToPreset = (preset: UserPreset) => {
    const snapshot = sizes.map((s) => ({ wCm: s.wCm, hCm: s.hCm, count: s.count }));
    setPresetConfirm({ kind: 'save', name: preset.name, snapshot });
  };

  const requestDeleteUserPreset = (preset: UserPreset) => {
    setPresetConfirm({ kind: 'delete', name: preset.name });
  };

  const cancelPresetConfirm = () => setPresetConfirm(null);

  const runPresetConfirm = () => {
    if (!presetConfirm) return;
    if (presetConfirm.kind === 'save') {
      const { name, snapshot } = presetConfirm;
      setSettings((s) => ({
        ...s,
        userPresets: s.userPresets.map((p) => (p.name === name ? { ...p, sizes: snapshot } : p)),
      }));
      setNotice(t('presetOverwritten', { name }));
    } else {
      const { name } = presetConfirm;
      setSettings((s) => ({ ...s, userPresets: s.userPresets.filter((p) => p.name !== name) }));
      setNotice(t('presetDeleted', { name }));
    }
    setPresetConfirm(null);
  };

  const exportUserPresets = () => {
    if (userPresets.length === 0) return;
    const blob = new Blob([buildPresetsExport(userPresets)], { type: 'application/json' });
    downloadBlob(blob, PRESETS_EXPORT_FILENAME);
    setNotice(t('presetsExported', { count: userPresets.length }));
  };

  const onPresetImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    let imported: UserPreset[] | null = null;
    try {
      imported = parsePresetsExport(await file.text());
    } catch { /* fall through to the invalid notice below */ }
    if (!imported || imported.length === 0) {
      setNotice(t('presetsImportInvalid'));
      return;
    }
    setSettings((s) => ({ ...s, userPresets: mergeUserPresets(s.userPresets, imported) }));
    setNotice(t('presetsImported', { count: imported.length }));
  };

  /* ---------------- export ---------------- */

  const exportDpiLabel = `${exportResolution} DPI`;

  const sheetBaseName = (ext: string) =>
    `photo-sheet_${paperPreset}_${trimNum(dims.wMM)}x${trimNum(dims.hMM)}mm_${exportResolution}dpi.${ext}`;

  const buildExportCanvas = useCallback((): HTMLCanvasElement => {
    const dpi = exportResolution;
    const pxPerMm = pxPerMmAtDpi(dpi);
    const W = Math.round(mmToPxAtDpi(dims.wMM, dpi));
    const H = Math.round(mmToPxAtDpi(dims.hMM, dpi));
    // Exports draw from the uncapped photo, like the crop Export button.
    // The 2400 px capped canvas stays for the responsive preview only.
    const exportFull = loadedImage
      ? makeFullCanvas(loadedImage.img, globalCrop.rotation, globalCrop.flip, Number.MAX_SAFE_INTEGER)
      : null;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    if (whiteBg) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
    }
    for (const item of layout.items) {
      if (!item.fitsOnPage) continue; // overflow copies are warned about, never exported
      const size = sizeById.get(item.sizeId);
      if (!size) continue;
      const x = Math.round(item.xMM * pxPerMm);
      const y = Math.round(item.yMM * pxPerMm);
      const w = Math.round(item.wMM * pxPerMm);
      const h = Math.round(item.hMM * pxPerMm);
      if (loadedImage && exportFull) {
        const tileCanvas = document.createElement('canvas');
        tileCanvas.width = w;
        tileCanvas.height = h;
        const tctx = tileCanvas.getContext('2d');
        if (tctx) {
          const box = resolveBox(size, globalCrop, exportFull.width, exportFull.height);
          drawBoxToCanvas(tctx, exportFull, box, backgroundColor, w, h, colorMode === 'grayscale');
          ctx.drawImage(tileCanvas, x, y);
        }
      } else {
        ctx.fillStyle = '#e6ebf4';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#7c8aa5';
        ctx.font = `700 ${Math.max(24, Math.round(w * 0.09))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelOf(size), x + w / 2, y + h / 2);
      }
      if (guides) {
        ctx.save();
        ctx.strokeStyle = 'rgba(120,135,160,0.9)';
        ctx.lineWidth = Math.max(2, pxPerMm * 0.18);
        ctx.setLineDash([pxPerMm * 0.9, pxPerMm * 0.7]);
        ctx.strokeRect(x, y, w, h);
        ctx.restore();
      }
    }
    if (gapGuides) {
      ctx.save();
      ctx.strokeStyle = 'rgba(120,135,160,0.9)';
      ctx.lineWidth = Math.max(2, pxPerMm * 0.18);
      ctx.setLineDash([pxPerMm * 0.9, pxPerMm * 0.7]);
      ctx.beginPath();
      for (const seg of computeGapGuides(layout.items, gapMM)) {
        const sx = seg.xMM * pxPerMm;
        const sy = seg.yMM * pxPerMm;
        ctx.moveTo(sx, sy);
        if (seg.orientation === 'vertical') ctx.lineTo(sx, sy + seg.lengthMM * pxPerMm);
        else ctx.lineTo(sx + seg.lengthMM * pxPerMm, sy);
      }
      ctx.stroke();
      ctx.restore();
    }
    return canvas;
  }, [dims, layout, sizeById, loadedImage, globalCrop, whiteBg, backgroundColor, guides, gapGuides, gapMM, colorMode, exportResolution]);

  /**
   * Export the single edited photo as a PNG at full source resolution.
   * Rotation, flip, the crop box, the background colour, and the colour
   * mode all apply through the same tile renderer the sheet uses.
   */
  const buildEditedPhotoCanvas = useCallback((): HTMLCanvasElement | null => {
    if (!loadedImage) return null;
    const src = makeFullCanvas(loadedImage.img, globalCrop.rotation, globalCrop.flip, Number.MAX_SAFE_INTEGER);
    const box = resolveBox(selectedSize, globalCrop, src.width, src.height);
    const tw = Math.max(1, Math.round(box.wFrac * src.width));
    const th = Math.max(1, Math.round(box.hFrac * src.height));
    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    drawBoxToCanvas(ctx, src, box, backgroundColor, tw, th, colorMode === 'grayscale');
    return canvas;
  }, [loadedImage, globalCrop, selectedSize, backgroundColor, colorMode]);

  const onExportPhoto = () => {
    if (busy) return;
    const canvas = buildEditedPhotoCanvas();
    if (!canvas) return;
    const base = (loadedImage?.name || 'photo').replace(/\.[^.]+$/, '') || 'photo';
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `${base}-edited.png`);
      setNotice(t('exportedPhoto'));
    }, 'image/png');
  };

  /** Open the edited photo large in an overlay. This is a plain page
   * overlay, not the Fullscreen API, so it works everywhere. */
  const onViewPhoto = async () => {
    if (busy) return;
    const canvas = buildEditedPhotoCanvas();
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return;
    setViewerUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(blob);
    });
  };

  const closeViewer = () => {
    setViewerUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };

  const onDownloadPng = async () => {
    if (busy) return;
    setBusyExport(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 30));
      const canvas = buildExportCanvas();
      await new Promise<void>((resolve) => {
        canvas.toBlob((blob) => {
          if (blob) downloadBlob(blob, sheetBaseName('png'));
          setNotice(t('exportedPng', { dpi: exportDpiLabel }));
          resolve();
        }, 'image/png');
      });
    } finally {
      setBusyExport(false);
    }
  };

  /** Build the exact-size PDF once, shared by download and Android print. */
  const buildPdfBlob = useCallback((): Blob => {
    const canvas = buildExportCanvas();
    try {
      const portrait = dims.wMM <= dims.hMM;
      const doc = new jsPDF({
        orientation: portrait ? 'portrait' : 'landscape',
        unit: 'mm',
        format: [dims.wMM, dims.hMM],
        compress: true,
      });
      doc.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, dims.wMM, dims.hMM, undefined, 'FAST');
      return doc.output('blob');
    } catch {
      return makePdfBlob(canvas.toDataURL('image/jpeg', 0.92), canvas.width, canvas.height, dims.wMM, dims.hMM);
    }
  }, [buildExportCanvas, dims]);

  const onDownloadPdf = async () => {
    if (busy) return;
    setBusyExport(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 30));
      downloadBlob(buildPdfBlob(), sheetBaseName('pdf'));
      setNotice(t('exportedPdf'));
    } finally {
      setBusyExport(false);
    }
  };

  /**
   * The browser print prompt itself works on Android. Its size errors came
   * from mm units (see the beforeprint conversion) and from the page box
   * being ignored when the printer paper differs, so the prompt stays and
   * the size is fixed at the source instead. See NOTES Phase 29.
   */
  /**
   * Print tiles at the chosen resolution (Phase 77). The preview tiles
   * are capped at 600 px wide from the capped preview photo, so print
   * swaps in tiles rendered at the Other resolution from the uncapped
   * photo, then restores the preview tiles after printing. The browser
   * print prompt and exact mm page box stay exactly as before.
   */
  const buildPrintUrls = (): Map<string, string> | null => {
    if (!loadedImage) return null;
    const src = makeFullCanvas(loadedImage.img, globalCrop.rotation, globalCrop.flip, Number.MAX_SAFE_INTEGER);
    const map = new Map<string, string>();
    for (const size of sizes) {
      const tw = Math.max(1, Math.round(mmToPxAtDpi(size.wCm * 10, exportResolution)));
      const th = Math.max(1, Math.round(mmToPxAtDpi(size.hCm * 10, exportResolution)));
      const canvas = document.createElement('canvas');
      canvas.width = tw;
      canvas.height = th;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      const box = resolveBox(size, globalCrop, src.width, src.height);
      drawBoxToCanvas(ctx, src, box, backgroundColor, tw, th, colorMode === 'grayscale');
      map.set(size.id, canvas.toDataURL('image/jpeg', 0.92));
    }
    return map;
  };

  const onPrint = () => {
    if (busy) return;
    const urls = buildPrintUrls();
    if (!urls) {
      window.print();
      return;
    }
    setPrintUrls(urls);
    requestAnimationFrame(() => {
      window.print();
      window.setTimeout(() => setPrintUrls(null), 50);
    });
  };

  /**
   * Hand the exact-size PDF to another app through the system share sheet
   * (for example a printer vendor app such as Epson iPrint). Falls back to
   * downloading the PDF where file sharing is unavailable.
   */
  const onSharePrint = async () => {
    if (busy) return;
    const blob = buildPdfBlob();
    const file = new File([blob], sheetBaseName('pdf'), { type: 'application/pdf' });
    const canShareFiles =
      typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
    if (canShareFiles && typeof navigator.share === 'function') {
      try {
        await navigator.share({ files: [file], title: t('appTitle') });
        setNotice(t('sharePdfHint'));
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        // fall through to download
      }
    }
    downloadBlob(blob, sheetBaseName('pdf'));
    setNotice(t('exportedPdf'));
  };

  /* ---------------- warnings / summary ---------------- */

  const warningMessages: string[] = [];
  if (layout.totalCopies === 0) warningMessages.push(t('warningNoCopies'));
  const badCount = layout.items.filter((i) => !i.fitsOnPage).length;
  if (badCount > 0) warningMessages.push(t('warningOverflow', { count: badCount }));
  for (const w of layout.warnings) {
    if (w.startsWith('oversized-width:') || w.startsWith('oversized-height:')) {
      const sid = w.split(':')[1];
      const size = sid ? sizeById.get(sid) : undefined;
      if (size) warningMessages.push(t('warningOversized', { label: labelOf(size) }));
    }
  }
  const dedupWarnings = warningMessages.filter((m, i) => warningMessages.indexOf(m) === i);



  /* Used strip height bracket outside the left edge of the paper
     (Phases 54 and 55). It spans the top margin, the stacked content, and
     the bottom margin, capped at the paper height when copies overflow.
     The fit calculation reserves a gutter for it on the left. Preview
     only, never printed. */
  const bracketHeightPx =
    Math.max(0, Math.min(layout.stripHeightMM, dims.hMM)) * (96 / 25.4) * previewScale;

  const paperOptions: Array<{ value: PaperPresetKey; label: string }> = [
    { value: 'A4', label: 'A4 - 210 × 297 mm' },
    { value: 'F4', label: 'F4 - 215 × 330 mm' },
    { value: 'A5', label: 'A5 - 148 × 210 mm' },
    { value: 'Letter', label: 'Letter - 216 × 279 mm' },
    { value: 'Legal', label: 'Legal - 216 × 356 mm' },
    { value: '4R', label: '4R - 102 × 152 mm' },
    { value: '5R', label: '5R - 127 × 178 mm' },
    { value: 'Custom', label: t('custom') },
  ];

  /* --------------------------------- render --------------------------------- */

  return (
    <>
      {ANALYTICS_ENABLED && <Analytics/>}
      <main
        className="layout"
        style={{ '--sidebar-w': `${sidebarWidth}px` } as CSSProperties}
        >
        <aside
          className={sheetOpen ? 'panel no-print sheet-open' : 'panel no-print'}
          id="controlsPanel"
          data-sheet-section={sheetSection}
        >
          <div className="sheet-head no-print">
            <span>{t('controls')}</span>
            <button
              type="button"
              id="mobileCloseSheetBtn"
              className="btn btn-small"
              aria-label={t('close')}
              onClick={() => closeSheet()}
            >
              <IconClose size={16} />
            </button>
          </div>
          <section className="card" id="uploadCard">
            <h2>{t('photo')}</h2>
            <div
              id="dropZone"
              className={dragOver ? 'dropzone drag-over' : 'dropzone'}
              onDragEnter={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDropZoneDrop}
            >
              <div className="dz-icon" aria-hidden="true"><IconImage size={34} /></div>
              <p className="drop-hint">{t('dropHint')}</p>
              <div className="btn-row">
                <button type="button" id="pickPhotoBtn" className="btn btn-primary" onClick={(e) => { e.stopPropagation(); photoInputRef.current?.click(); }}>
                  <IconUpload size={16} /> {t('choosePhoto')}
                </button>
                <button type="button" id="cameraBtn" className="btn" onClick={(e) => { e.stopPropagation(); void openCamera(); }}>
                  <IconCamera size={16} /> {t('takePhoto')}
                </button>
                <button type="button" id="pastePhotoBtn" className="btn" onClick={(e) => { e.stopPropagation(); void pasteFromClipboard(); }}>
                  <IconPaste size={16} /> {t('pastePhoto')}
                </button>
              </div>
              <p className="hint">{t('orSample')}</p>
              <button type="button" id="sampleBtn" className="btn btn-ghost" onClick={(e) => { e.stopPropagation(); makeSamplePhoto(); }}>
                <IconImage size={16} /> {t('useSample')}
              </button>
              <input
                type="file"
                id="photoInput"
                ref={photoInputRef}
                accept="image/*"
                hidden
                onChange={onFileInput}
              />
              <input
                type="file"
                id="cameraInput"
                ref={cameraInputRef}
                accept="image/*"
                capture="environment"
                hidden
                onChange={onFileInput}
              />
            </div>
            <label>{t('colorMode')}</label>
            <button
              type="button"
              id="colorModeToggleBtn"
              className={colorMode === 'grayscale' ? 'color-toggle is-gray' : 'color-toggle'}
              role="switch"
              aria-checked={colorMode === 'grayscale'}
              aria-label={t('colorMode')}
              onClick={() => update({ colorMode: (colorMode === 'grayscale' ? 'color' : 'grayscale') as ColorMode })}
            >
              <span className={colorMode === 'color' ? 'color-toggle-label is-active' : 'color-toggle-label'}>{t('color')}</span>
              <span className="color-toggle-track" aria-hidden="true"><span className="color-toggle-knob" /></span>
              <span className={colorMode === 'grayscale' ? 'color-toggle-label is-active' : 'color-toggle-label'}>{t('grayscale')}</span>
            </button>
            <p id="photoInfo" className="hint" role="status">{notice || t('noPhoto')}</p>
            <label htmlFor="bgSelect">{t('backgroundColor')}</label>
            <select
              id="bgSelect"
              value={backgroundMode}
              onChange={(e) => {
                const v = e.target.value as 'white' | 'red' | 'blue' | 'custom';
                if (v === 'custom') {
                  update({ backgroundMode: 'custom' });
                } else {
                  update({
                    backgroundMode: v,
                    backgroundColor: v === 'white' ? '#ffffff' : v === 'red' ? '#ff0000' : '#0000ff',
                  });
                }
              }}
            >
              <option value="white">{t('white')}</option>
              <option value="red">{t('red')}</option>
              <option value="blue">{t('blue')}</option>
              <option value="custom">{t('custom')}</option>
            </select>
            {backgroundMode === 'custom' && (
              <div className="grid2" style={{ gap: '.6rem' }}>
                <input
                  type="color"
                  id="bgCustomColor"
                  value={/^#[0-9a-fA-F]{6}$/.test(backgroundColor) ? backgroundColor : '#ffffff'}
                  onChange={(e) => update({ backgroundColor: e.target.value })}
                  style={{ width: '100%' }}
                />
                <input
                  type="text"
                  id="bgHex"
                  placeholder="#ff0000"
                  value={backgroundColor || '#ffffff'}
                  onChange={(e) => update({ backgroundColor: e.target.value })}
                  style={{ width: '100%' }}
                />
              </div>
            )}
            <p className="bg-remove-link">
              <IconExternal size={14} />
              <a href="https://removebg.net/" target="_blank" rel="noreferrer">{t('alternativeRemover')}</a>
            </p>
          </section>

          <section className="card" id="cropCard">
            <h2>{t('crop')}</h2>
            <p className="hint">{t('cropHint')}</p>
            <div className="crop-ratio-row">
              <label htmlFor="cropRatioSelect">{t('cropRatio')}</label>
              <div className="crop-ratio-pick">
                <select
                  id="cropRatioSelect"
                  value={cropRatioValue}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v.startsWith('custom:')) setCropRatio('custom', Number(v.slice('custom:'.length)));
                    else setCropRatio(v as CropRatioMode);
                  }}
                >
                  {cropRatioOptions.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                  {!cropRatioOptions.some((o) => o.value === cropRatioValue) && (
                    <option value={cropRatioValue}>{formatAspectFraction(selectedBox!.aspect)}</option>
                  )}
                </select>
                {selectedBox?.ratio === 'free' && (
                  <p className="hint crop-ratio-value" id="cropRatioValue">
                    {formatAspectFraction(selectedBox.aspect)}
                  </p>
                )}
              </div>
            </div>
            <div
              id="cropViewport"
              className="crop-viewport"
              ref={cropViewportRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endPointer}
              onPointerCancel={endPointer}
            >
              <div className="crop-window">
                {/* The chosen background colour covers only the photo
                    rectangle itself, regardless of the white paper
                    toggle, which only affects the surrounding sheet.
                    The frame margins keep the checkerboard, so the
                    photo bounds stay obvious. */}
                {loadedImage && displayRect && (
                  <div
                    className="crop-photo-bg"
                    style={{
                      left: displayRect.ox,
                      top: displayRect.oy,
                      width: displayRect.dw,
                      height: displayRect.dh,
                      backgroundColor,
                    }}
                  />
                )}
                {loadedImage && fullUrl && (
                  <img
                    id="cropImg"
                    alt=""
                    draggable={false}
                    src={fullUrl}
                    style={cropImgStyle}
                  />
                )}
                {selectedBox && cropBoxStyle && displayRect && (() => {
                  // Dim only the photo outside the crop box. The frame
                  // margins beside the photo stay undimmed, so a full-photo
                  // box (right after reset) shows no darkened overlay.
                  const bx = cropBoxStyle.left as number;
                  const by = cropBoxStyle.top as number;
                  const bw = cropBoxStyle.width as number;
                  const bh = cropBoxStyle.height as number;
                  const { ox, oy, dw, dh } = displayRect;
                  return (
                    <>
                      <div className="crop-mask" style={{ left: ox, top: oy, width: dw, height: Math.max(0, by - oy) }} />
                      <div className="crop-mask" style={{ left: ox, top: by + bh, width: dw, height: Math.max(0, oy + dh - (by + bh)) }} />
                      <div className="crop-mask" style={{ left: ox, top: by, width: Math.max(0, bx - ox), height: bh }} />
                      <div className="crop-mask" style={{ left: bx + bw, top: by, width: Math.max(0, ox + dw - (bx + bw)), height: bh }} />
                    </>
                  );
                })()}
              </div>
              {loadedImage && selectedBox && (
                <div
                  className="crop-box"
                  style={cropBoxStyle}
                  onPointerDown={startCropDrag('move', 'move')}
                  onPointerMove={onCropDragMove}
                  onPointerUp={onCropDragEnd}
                  onPointerCancel={onCropDragEnd}
                >
                  {CROP_HANDLES.map((h) => (
                    <div
                      key={h.t}
                      className={`crop-handle ${h.cls}`}
                      data-edge={h.t}
                      aria-hidden="true"
                      onPointerDown={startCropDrag('resize', h.t)}
                      onPointerMove={onCropDragMove}
                      onPointerUp={onCropDragEnd}
                      onPointerCancel={onCropDragEnd}
                    />
                  ))}
                </div>
              )}
              {!loadedImage && <div className="crop-empty">{t('cropEmpty')}</div>}
            </div>
            <div className="crop-ctrls">
              <label htmlFor="cropZoom">{t('zoom')}</label>
              <input
                type="range"
                id="cropZoom"
                min={1}
                max={4}
                step={0.01}
                value={zoomValue}
                disabled={!loadedImage}
                onPointerDown={() => setDraggingCrop(true)}
                onPointerUp={() => setDraggingCrop(false)}
                onChange={(e) => {
                  applyZoom(clampNum(Number(e.target.value), 1, 4, 1));
                }}
              />
              <button
                type="button"
                id="cropResetBtn"
                className="btn btn-small"
                disabled={!loadedImage}
                onClick={() => {
                  // Reset the framing but keep the chosen crop ratio. Clearing
                  // the boxes used to fall back to the first size ratio.
                  setSettings((st) => {
                    const refSize = st.sizes.find((x) => x.id === selectedCropSizeId) ?? st.sizes[0];
                    const refBox = refSize ? st.crop.boxes[refSize.id] : undefined;
                    let ratio: CropRatioMode = refBox?.ratio ?? 'native';
                    let aspect = refBox?.aspect;
                    if (ratio === 'size' && refSize) {
                      ratio = 'custom';
                      aspect = refSize.wCm / refSize.hCm;
                    }
                    const boxes: CropState['boxes'] = {};
                    for (const size of st.sizes) {
                      boxes[size.id] = { cx: 0.5, cy: 0.5, wFrac: 1, hFrac: 1, ratio, aspect };
                    }
                    return { ...st, crop: { flip: false, rotation: 0, boxes } };
                  });
                }}
              >
                <IconReset size={15} /> {t('resetCrop')}
              </button>
              <button
                type="button"
                id="cropFlipBtn"
                className="btn btn-small"
                disabled={!loadedImage}
                onClick={() => {
                  updateCrop({ flip: !globalCrop.flip });
                }}
              >
                <IconFlip size={15} /> {t('flip')}
              </button>
              <button
                type="button"
                id="cropRotateBtn"
                className="btn btn-small"
                disabled={!loadedImage}
                onClick={() => {
                  const next = ((globalCrop.rotation + 90) % 360) as RotationDeg;
                  updateCrop({ rotation: next });
                }}
              >
                <IconRotate size={15} /> {t('rotate')}
              </button>
              <button
                type="button"
                id="exportPhotoBtn"
                className="btn btn-small"
                disabled={!loadedImage}
                onClick={() => onExportPhoto()}
              >
                <IconDownload size={15} /> {t('exportPhoto')}
              </button>
              <button
                type="button"
                id="viewPhotoBtn"
                className="btn btn-small"
                disabled={!loadedImage || busy}
                onClick={() => { void onViewPhoto(); }}
              >
                <IconExpand size={15} /> {t('viewPhoto')}
              </button>
            </div>
          </section>

          <section className="card" id="paperCard">
            <h2>{t('paper')}</h2>
            <label htmlFor="paperSelect">{t('paperSize')}</label>
            <select
              id="paperSelect"
              value={paperPreset}
              onChange={(e) => update({ paperPreset: e.target.value as PaperPresetKey })}
            >
              {paperOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <label>{t('orientation')}</label>
            <div className="chips" role="group" aria-label={t('orientation')}>
              <button
                type="button"
                id="orientationPortraitBtn"
                className="chip"
                aria-pressed={orientation === 'portrait'}
                onClick={() => update({ orientation: 'portrait' })}
              >
                {t('portrait')}
              </button>
              <button
                type="button"
                id="orientationLandscapeBtn"
                className="chip"
                aria-pressed={orientation === 'landscape'}
                onClick={() => update({ orientation: 'landscape' })}
              >
                {t('landscape')}
              </button>
            </div>
            {paperPreset === 'Custom' && (
              <div id="customPaperRow" className="grid2">
                <div>
                  <label htmlFor="customW">{t('widthMM')}</label>
                  <NumberField
                    id="customW"
                    value={dims.wMM}
                    min={30}
                    max={1000}
                    step={1}
                    onCommit={(v) => {
                      const c = clampNum(v, 30, 1000, dims.wMM);
                      update(orientation === 'landscape' ? { customHMM: c } : { customWMM: c });
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="customH">{t('heightMM')}</label>
                  <NumberField
                    id="customH"
                    value={dims.hMM}
                    min={30}
                    max={1000}
                    step={1}
                    onCommit={(v) => {
                      const c = clampNum(v, 30, 1000, dims.hMM);
                      update(orientation === 'landscape' ? { customWMM: c } : { customHMM: c });
                    }}
                  />
                </div>
              </div>
            )}
            <div className="grid2">
              <div>
                <label htmlFor="marginInput">{t('marginMM')}</label>
                <NumberField
                  id="marginInput"
                  value={marginMM}
                  min={0}
                  max={50}
                  step={0.5}
                  onCommit={(v) => update({ marginMM: clampNum(v, 0, 50, marginMM) })}
                />
              </div>
              <div>
                <label htmlFor="gapInput">{t('gapMM')}</label>
                <NumberField
                  id="gapInput"
                  value={gapMM}
                  min={0}
                  max={50}
                  step={0.5}
                  onCommit={(v) => update({ gapMM: clampNum(v, 0, 50, gapMM) })}
                />
              </div>
            </div>
            <label className="check">
              <input type="checkbox" id="guidesToggle" checked={guides} onChange={(e) => update({ guides: e.target.checked })} />
              <span>{t('cutGuides')}</span>
            </label>
            <label className="check">
              <input type="checkbox" id="gapGuidesToggle" checked={gapGuides} onChange={(e) => update({ gapGuides: e.target.checked })} />
              <span>{t('gapGuides')}</span>
            </label>
            <label className="check">
              <input type="checkbox" id="optimizePackingToggle" checked={optimizePacking} onChange={(e) => update({ optimizePacking: e.target.checked })} />
              <span>{t('optimizePacking')}</span>
            </label>
            <label className="check">
              <input type="checkbox" id="whiteBgToggle" checked={whiteBg} onChange={(e) => update({ whiteBg: e.target.checked })} />
              <span>{t('whiteBg')}</span>
            </label>
          </section>

          <section className="card" id="sizesCard">
            <h2>{t('photoSizes')}</h2>
            <div id="sizeList">
              {sizes.map((s) => (
                <div key={s.id} className="size-row" data-size-id={s.id}>
                  <div className="size-row-head">
                    <span className="size-label">{labelOf(s)}</span>
                    <button
                      type="button"
                      className="remove-size"
                      aria-label={t('removeSize')}
                      title={t('removeSize')}
                      onClick={() => removeSize(s.id)}
                    >
                      ×
                    </button>
                  </div>
                  <div className="size-dims">
                    <div>
                      <label>{t('widthCm')}</label>
                      <NumberField
                        className="dim-w"
                        value={s.wCm}
                        min={0.5}
                        max={100}
                        step={0.5}
                        onCommit={(v) => updateSize(s.id, { wCm: clampNum(v, 0.5, 100, s.wCm) })}
                      />
                    </div>
                    <div>
                      <label>{t('heightCm')}</label>
                      <NumberField
                        className="dim-h"
                        value={s.hCm}
                        min={0.5}
                        max={100}
                        step={0.5}
                        onCommit={(v) => updateSize(s.id, { hCm: clampNum(v, 0.5, 100, s.hCm) })}
                      />
                    </div>
                    <div>
                      <label>{t('copies')}</label>
                      <div className="counter">
                        <button
                          type="button"
                          aria-label="−"
                          onClick={() => updateSize(s.id, { count: clampInt(s.count - 1, 0, MAX_COUNT, 0) })}
                        >
                          <IconMinus size={14} />
                        </button>
                        <NumberField
                          className="count-input"
                          value={s.count}
                          min={0}
                          max={MAX_COUNT}
                          step={1}
                          onCommit={(v) => updateSize(s.id, { count: clampInt(v, 0, MAX_COUNT, 0) })}
                        />
                        <button
                          type="button"
                          aria-label="+"
                          onClick={() => updateSize(s.id, { count: clampInt(s.count + 1, 0, MAX_COUNT, 0) })}
                        >
                          <IconPlus size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <p className="hint">{t('addPresetSize')}</p>
            <div id="sizePresetButtons" className="btn-row wrap">
              {SIZE_PRESETS.map((p) => (
                <button
                  key={labelOf(p)}
                  type="button"
                  className="btn btn-small preset-size-btn"
                  data-w-cm={p.wCm}
                  data-h-cm={p.hCm}
                  aria-label={`${labelOf(p)} cm`}
                  title={`${labelOf(p)} cm`}
                  onClick={() => addPresetSize(p.wCm, p.hCm)}
                >
                  {labelOf(p)}
                </button>
              ))}
            </div>
            <button type="button" id="addSizeBtn" className="btn btn-ghost" onClick={addCustomSize}>
              {t('addCustomSize')}
            </button>
          </section>

          <section className="card" id="presetsCard">
            <h2>{t('presets')}</h2>
            <div id="builtinPresets" className="btn-row wrap">
              {BUILTIN_PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className="btn btn-small"
                  title={describeParts(p.parts)}
                  onClick={() => applyPresetParts(p.parts)}
                >
                  {t(p.key)}
                </button>
              ))}
            </div>
            <h3>{t('myPresets')}</h3>
            <div id="userPresets" className="preset-list">
              {userPresets.length === 0 ? (
                <p className="hint" id="noUserPresets">{t('noUserPresets')}</p>
              ) : (
                userPresets.map((preset, idx) => (
                  <div key={`${preset.name}-${idx}`} className="preset-item">
                    <span className="preset-name">
                      {preset.name}{' '}
                      <span className="preset-desc">
                        {preset.sizes.map((x) => `${labelOf(x)} ×${x.count}`).join(' + ')}
                      </span>
                    </span>
                    <div className="preset-actions">
                      <button type="button" className="btn btn-small preset-apply-btn" onClick={() => applyUserPreset(preset)}>
                        {t('apply')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-small preset-save-btn"
                        aria-label={t('saveSizesToPreset', { name: preset.name })}
                        onClick={() => saveCurrentSizesToPreset(preset)}
                      >
                        {t('savePreset')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-small preset-delete-btn"
                        aria-label={`${t('delete')} ${preset.name}`}
                        onClick={() => requestDeleteUserPreset(preset)}
                      >
                        {t('delete')}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="btn-row">
              <input
                type="text"
                id="presetNameInput"
                maxLength={40}
                placeholder={t('presetNamePh')}
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
              />
              <button type="button" id="savePresetBtn" className="btn btn-small" onClick={saveUserPreset}>
                {t('savePreset')}
              </button>
            </div>
            <div className="btn-row wrap">
              <button
                type="button"
                id="exportPresetsBtn"
                className="btn btn-small"
                disabled={userPresets.length === 0}
                onClick={exportUserPresets}
              >
                <IconDownload size={16} /> {t('exportPresets')}
              </button>
              <button
                type="button"
                id="importPresetsBtn"
                className="btn btn-small"
                onClick={() => presetImportRef.current?.click()}
              >
                <IconUpload size={16} /> {t('importPresets')}
              </button>
              <input
                type="file"
                id="presetImportInput"
                ref={presetImportRef}
                accept=".json,application/json"
                hidden
                onChange={onPresetImportFile}
              />
            </div>
          </section>
          <section className="card" id="otherCard">
            <h2>{t('other')}</h2>
            <label htmlFor="langSelect">{t('language')}</label>
            <select
              id="langSelect"
              aria-label={t('language')}
              value={lang}
              onChange={(e) => {
                const next = (LANGUAGES.some((l) => l.value === e.target.value) ? e.target.value : 'en') as Lang;
                update({ lang: next });
              }}
            >
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>{l.label}</option>
              ))}
            </select>
            <label htmlFor="exportResolutionSelect">{t('exportResolution')}</label>
            <select
              id="exportResolutionSelect"
              aria-label={t('exportResolution')}
              value={String(exportResolution)}
              onChange={(e) => {
                const next = (Number(e.target.value) === 600 ? 600 : 300) as ExportResolution;
                update({ exportResolution: next });
              }}
            >
              <option value="300">300 DPI</option>
              <option value="600">600 DPI</option>
            </select>
            <p className="hint">{t('exportResolutionHint')}</p>
            <p className="hint">{t('footerNote')}</p>
            <p className="other-links">
              <IconExternal size={14} />
              <a href="https://github.com/VictoSN/Photo-Sheet-Maker" target="_blank" rel="noreferrer">GitHub</a>
            </p>
            <p className="hint version-line">{APP_VERSION_LABEL}</p>
          </section>
        </aside>

        <div
          className="sidebar-resizer no-print"
          role="separator"
          aria-orientation="vertical"
          aria-label={t('resizeSidebar')}
          tabIndex={0}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            sidebarDragRef.current = { startX: e.clientX, startW: sidebarWidth };
          }}
          onPointerMove={(e) => {
            const drag = sidebarDragRef.current;
            if (!drag) return;
            const dx = e.clientX - drag.startX;
            const signed = document.documentElement.dir === 'rtl' ? -dx : dx;
            update({ sidebarWidth: Math.round(clampNum(drag.startW + signed, 260, 560, 360)) });
          }}
          onPointerUp={() => { sidebarDragRef.current = null; }}
          onPointerCancel={() => { sidebarDragRef.current = null; }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') update({ sidebarWidth: clampInt(sidebarWidth - 16, 260, 560, 360) });
            else if (e.key === 'ArrowRight') update({ sidebarWidth: clampInt(sidebarWidth + 16, 260, 560, 360) });
          }}
        />

        <section className="preview-pane">
          <div className="toolbar no-print">
            <div className="toolbar-info">
              <strong id="layoutSummary" role="status">
                {t('summary', { copies: layout.totalCopies, rows: layout.rows })}
              </strong>
              <span id="paperInfo" className="hint">
                {t('paperInfo', {
                  preset: paperPreset === 'Custom' ? t('paperCustomName') : paperPreset,
                  w: trimNum(dims.wMM),
                  h: trimNum(dims.hMM),
                  uw: trimNum(layout.usableWMM),
                  uh: trimNum(layout.usableHMM),
                })}
              </span>
            </div>
            <div className="toolbar-buttons">
            <div className="btn-row zoom-ctrls" aria-label={t('zoom')}>
              <button
                type="button"
                id="zoomOutBtn"
                className="btn btn-small"
                aria-label={t('zoomOut')}
                onClick={() => update({ previewZoom: clampNum(previewZoom / 1.25, 0.25, 4, 1) })}
              >
                <IconMinus size={15} />
              </button>
              <span id="zoomLevel" className="zoom-level">{Math.round(previewZoom * 100)}%</span>
              <button
                type="button"
                id="zoomInBtn"
                className="btn btn-small"
                aria-label={t('zoomIn')}
                onClick={() => update({ previewZoom: clampNum(previewZoom * 1.25, 0.25, 4, 1) })}
              >
                <IconPlus size={15} />
              </button>
              <button
                type="button"
                id="fitZoomBtn"
                className="btn btn-small"
                onClick={() => update({ previewZoom: 1 })}
              >
                <IconFit size={15} /> {t('fitPage')}
              </button>
            </div>
            <div className="btn-row export-ctrls">
              <button type="button" id="printBtn" className="btn" onClick={onPrint}>
                <IconPrint size={16} /> <span>{t('print')}</span>
              </button>
              <div className="download-menu">
                <button
                  type="button"
                  id="downloadBtn"
                  className="btn btn-primary"
                  aria-haspopup="menu"
                  aria-expanded={downloadOpen}
                  disabled={busy}
                  onClick={() => setDownloadOpen((open) => !open)}
                >
                  <IconDownload size={16} /> <span>{t('download')}</span> <IconChevron size={14} />
                </button>
                {downloadOpen && (
                  <div className="download-options btn-row" role="menu" aria-label={t('download')}>
                    <button
                      type="button"
                      id="pdfBtn"
                      className="btn"
                      role="menuitem"
                      disabled={busy}
                      onClick={() => { setDownloadOpen(false); void onDownloadPdf(); }}
                    >
                      <IconDownload size={16} /> <span>{t('downloadPdf')}</span>
                    </button>
                    <button
                      type="button"
                      id="pngBtn"
                      className="btn"
                      role="menuitem"
                      disabled={busy}
                      onClick={() => { setDownloadOpen(false); void onDownloadPng(); }}
                    >
                      <IconDownload size={16} />
                      <span>{t('downloadPng')}</span>
                    </button>
                  </div>
                )}
              </div>
              <button type="button" id="sharePrintBtn" className="btn" onClick={() => { void onSharePrint(); }}>
                <IconShare size={16} /> <span>{t('printViaApp')}</span>
              </button>
            </div>
            </div>
          </div>

          {dedupWarnings.length > 0 && (
            <div id="warningBar" className="warning no-print" role="alert">
              {dedupWarnings.join(' ')}
            </div>
          )}

          <div
            id="previewScroll"
            ref={previewScrollRef}
            onPointerDown={onPreviewPointerDown}
            onPointerMove={onPreviewPointerMove}
            onPointerUp={onPreviewPointerEnd}
            onPointerCancel={onPreviewPointerEnd}
          >
            <div
              id="previewScaler"
              ref={(node) => {
                // scaler size is set imperatively from measured page size below
                if (node && pageRef.current) {
                  node.style.width = `${pageRef.current.offsetWidth * previewScale}px`;
                  node.style.height = `${pageRef.current.offsetHeight * previewScale}px`;
                } else if (node) {
                  node.style.width = '0px';
                  node.style.height = '0px';
                }
              }}
            >
              <div
                id="page"
                ref={pageRef}
                style={{
                  width: `${dims.wMM}mm`,
                  height: `${dims.hMM}mm`,
                  transform: `scale(${previewScale})`,
                  // The white toggle affects only the surrounding paper.
                  // Off shows the checkerboard sheet in the preview.
                  // Print CSS still forces a plain white page.
                  ...(whiteBg ? {} : {
                    backgroundColor: '#fffaf0',
                    backgroundImage: 'repeating-conic-gradient(#eadfc9 0% 25%, #fffaf0 0% 50%)',
                    backgroundSize: '14px 14px',
                  }),
                }}
              >
                {layout.items.map((item) => {
                  const size = sizeById.get(item.sizeId);
                  if (!size) return null;
                  const cls = [
                    'tile',
                    item.fitsOnPage ? '' : 'not-fit',
                    guides ? 'guides' : '',
                    colorMode === 'grayscale' && loadedImage ? 'grayscale' : '',
                    loadedImage ? '' : 'placeholder',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return (
                    <div
                      key={`${item.sizeId}-${item.index}`}
                      className={cls}
                      title={`${labelOf(size)} cm`}
                      style={{
                        left: `${item.xMM}mm`,
                        top: `${item.yMM}mm`,
                        width: `${item.wMM}mm`,
                        height: `${item.hMM}mm`,
                      }}
                    >
                      {loadedImage ? (
                        <img alt="" src={printUrls?.get(item.sizeId) ?? previewUrls.get(item.sizeId)} />
                      ) : (
                        <span>{labelOf(size)}</span>
                      )}
                    </div>
                  );
                })}
                {gapGuideSegments.map((seg, i) => (
                  <div
                    key={i}
                    className={`gap-guide ${seg.orientation}`}
                    style={
                      seg.orientation === 'vertical'
                        ? { left: `${seg.xMM}mm`, top: `${seg.yMM}mm`, height: `${seg.lengthMM}mm` }
                        : { left: `${seg.xMM}mm`, top: `${seg.yMM}mm`, width: `${seg.lengthMM}mm` }
                    }
                  />
                ))}
              </div>
              {layout.totalCopies > 0 && bracketHeightPx > 0 && (
                <div
                  id="usedHeightBracket"
                  className="used-height-bracket no-print"
                  style={{ left: '-20px', top: '0px', height: `${bracketHeightPx}px` }}
                >
                  <span className="used-height-bracket-label">
                    {`${trimNum(layout.stripHeightMM / 10)} cm`}
                  </span>
                </div>
              )}
            </div>
          </div>
          <p className="hint no-print preview-note">{t('printTip')}</p>
        </section>
      </main>

      {sheetOpen && (
        <button
          type="button"
          className="sheet-backdrop no-print"
          aria-label={t('close')}
          onClick={() => closeSheet()}
        />
      )}

      {presetConfirm && (
        <div className="confirm-backdrop no-print" onClick={cancelPresetConfirm}>
          <div
            className="confirm-dialog"
            id="confirmDialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirmDialogTitle"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="confirmDialogTitle">
              {presetConfirm.kind === 'save' ? t('savePreset') : t('delete')}
            </h3>
            <p>
              {presetConfirm.kind === 'save'
                ? t('confirmOverwritePreset', { name: presetConfirm.name })
                : t('confirmDeletePreset', { name: presetConfirm.name })}
            </p>
            <div className="confirm-btns">
              <button type="button" id="confirmCancelBtn" className="btn" autoFocus onClick={cancelPresetConfirm}>
                {t('cancel')}
              </button>
              <button type="button" id="confirmActionBtn" className="btn btn-primary" onClick={runPresetConfirm}>
                {presetConfirm.kind === 'save' ? t('savePreset') : t('delete')}
              </button>
            </div>
          </div>
        </div>
      )}

      {viewerUrl && (
        <div className="photo-viewer no-print" role="dialog" aria-label={t('viewPhoto')} onClick={closeViewer}>
          <img src={viewerUrl} alt={t('viewPhoto')} />
          <button type="button" className="btn viewer-close" onClick={closeViewer}>
            <IconClose size={16} /> {t('close')}
          </button>
        </div>
      )}

      {busy && (
        <div className="processing-overlay no-print" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <span>{t('processing')}</span>
        </div>
      )}

      {cameraOpen && (
        <div className="camera-modal no-print" role="dialog" aria-label={t('takePhoto')}>
          <video ref={cameraVideoRef} className="camera-video" autoPlay playsInline muted />
          <div className="camera-ctrls">
            {torchSupported && (
              <button
                type="button"
                id="cameraFlashBtn"
                className="btn"
                aria-label={t('flash')}
                aria-pressed={torchOn}
                onClick={() => { void toggleTorch(); }}
              >
                <IconFlash size={18} />
              </button>
            )}
            <button type="button" id="cameraCancelBtn" className="btn" onClick={closeCamera}>
              {t('cancel')}
            </button>
            <button
              type="button"
              id="cameraSwitchBtn"
              className="btn"
              aria-label={t('switchCamera')}
              onClick={() => { void switchCamera(); }}
            >
              <IconSwapCamera size={18} />
            </button>
            <button type="button" id="cameraCaptureBtn" className="btn btn-primary" onClick={captureFromCamera}>
              <IconCamera size={18} /> {t('capturePhoto')}
            </button>
          </div>
        </div>
      )}

      <nav className="mobile-nav no-print" aria-label={t('controls')}>
        <button type="button" className="mobile-nav-btn" onClick={() => openSheetSection('photo', 'uploadCard')}>
          <IconImage size={24} /><span>{t('photo')}</span>
        </button>
        <button type="button" className="mobile-nav-btn" onClick={() => openSheetSection('paper', 'paperCard')}>
          <IconDoc size={24} /><span>{t('paper')}</span>
        </button>
        <button type="button" className="mobile-nav-btn" onClick={() => openSheetSection('sizes', 'sizesCard')}>
          <IconGrid size={24} /><span>{t('photoSizes')}</span>
        </button>
        <button type="button" className="mobile-nav-btn" onClick={() => openSheetSection('other', 'otherCard')}>
          <IconSliders size={24} /><span>{t('other')}</span>
        </button>
      </nav>
    </>
  );
}
