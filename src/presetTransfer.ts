import type { UserPreset, UserPresetSize } from './types';

/** File name used for the exported preset JSON. */
export const PRESETS_EXPORT_FILENAME = 'photo-sheet-presets.json';

const MAX_NAME_LENGTH = 40;
const MAX_SIZE_CM = 100;
const MAX_COUNT = 99;

/**
 * Serialise the saved user presets to the JSON export format:
 * `{ app, version, presets }` where each preset is `{ name, sizes }`
 * with sizes in centimetres plus a copy count.
 */
export function buildPresetsExport(presets: UserPreset[]): string {
  const payload = {
    app: 'photo-sheet-maker',
    version: 1,
    presets: presets.map((p) => ({
      name: p.name,
      sizes: p.sizes.map((s) => ({ wCm: s.wCm, hCm: s.hCm, count: s.count })),
    })),
  };
  return JSON.stringify(payload, null, 2) + '\n';
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

function toFiniteNumber(v: unknown): number | null {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : (v as number);
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
}

function parseSize(raw: unknown): UserPresetSize | null {
  const rec = asRecord(raw);
  if (!rec) return null;
  const wCm = toFiniteNumber(rec.wCm);
  const hCm = toFiniteNumber(rec.hCm);
  if (wCm === null || hCm === null) return null;
  if (wCm <= 0 || wCm > MAX_SIZE_CM || hCm <= 0 || hCm > MAX_SIZE_CM) return null;
  const rawCount = toFiniteNumber(rec.count);
  const count = rawCount === null ? 0 : Math.min(MAX_COUNT, Math.max(0, Math.round(rawCount)));
  return { wCm, hCm, count };
}

function parsePreset(raw: unknown): UserPreset | null {
  const rec = asRecord(raw);
  if (!rec || typeof rec.name !== 'string') return null;
  const name = rec.name.trim().slice(0, MAX_NAME_LENGTH);
  if (!name || !Array.isArray(rec.sizes)) return null;
  const sizes = rec.sizes.map(parseSize).filter((s): s is UserPresetSize => s !== null);
  if (sizes.length === 0) return null;
  return { name, sizes };
}

/**
 * Parse preset JSON text. Accepts the export format above, a bare array of
 * presets, a `{ userPresets }` object, or a single preset object. Invalid
 * entries are skipped. Returns null when the text is not preset JSON at
 * all, and an empty array when it parses but holds no usable preset.
 */
export function parsePresetsExport(text: string): UserPreset[] | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  let list: unknown[] | null = null;
  if (Array.isArray(data)) {
    list = data;
  } else {
    const rec = asRecord(data);
    if (!rec) return null;
    if (Array.isArray(rec.presets)) list = rec.presets;
    else if (Array.isArray(rec.userPresets)) list = rec.userPresets;
    else if (typeof rec.name === 'string' && Array.isArray(rec.sizes)) list = [rec];
  }
  if (!list) return null;
  const presets = list.map(parsePreset).filter((p): p is UserPreset => p !== null);
  // A repeated name in one file keeps the last entry, like saving does.
  const byName = new Map<string, UserPreset>();
  for (const p of presets) byName.set(p.name, p);
  return [...byName.values()];
}

/** Add imported presets, replacing any saved preset with the same name. */
export function mergeUserPresets(existing: UserPreset[], imported: UserPreset[]): UserPreset[] {
  const merged = existing.map((p) => ({ name: p.name, sizes: p.sizes.map((s) => ({ ...s })) }));
  for (const p of imported) {
    const idx = merged.findIndex((x) => x.name === p.name);
    const copy = { name: p.name, sizes: p.sizes.map((s) => ({ ...s })) };
    if (idx >= 0) merged[idx] = copy;
    else merged.push(copy);
  }
  return merged;
}
