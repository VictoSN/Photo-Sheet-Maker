export type Lang =
  | 'en' | 'id' | 'ms' | 'es' | 'fr' | 'de' | 'pt' | 'it' | 'nl'
  | 'vi' | 'ja' | 'ko' | 'zh' | 'hi' | 'ar';

export type PaperPresetKey =
  | 'A4' | 'F4' | 'A5' | 'Letter' | 'Legal' | '4R' | '5R' | 'Custom';

export interface PhotoSize {
  id: string;
  /** centimetres */
  wCm: number;
  hCm: number;
  count: number;
}

export type RotationDeg = 0 | 90 | 180 | 270;

/**
 * One global crop for the whole photo, shared by every output size.
 * The base image is the original after rotation, flip, and edge insets.
 * Zoom and pan then cover-fit that base into each tile aspect ratio.
 */
/**
 * Crop box aspect lock. `size` is the legacy default and follows the photo
 * size aspect. `native` follows the original photo aspect. `custom` uses
 * the stored aspect value (a photo size ratio chosen from the dropdown).
 */
export type CropRatioMode = 'size' | '34' | '43' | 'free' | 'native' | 'custom';

/** One size's crop box in fraction-of-photo coordinates. */
export interface SizeCropBox {
  /** Centre of the box, as a fraction of photo width and height */
  cx: number;
  cy: number;
  /** Box width as a fraction of photo width. Height follows the ratio unless free. */
  wFrac: number;
  /** Box height as a fraction of photo height. Only used when ratio is free. */
  hFrac?: number;
  /** Aspect lock for this box. Missing means size. */
  ratio?: CropRatioMode;
  /** Width over height aspect used when ratio is custom. */
  aspect?: number;
}

/**
 * Global orientation plus one crop box per photo size (all sizes mirror the
 * same shared box since Phase 44). Each tile cover-fits the box, centred,
 * cropping only the symmetric overflow when aspects differ. Zoom changes
 * scale every box proportionally.
 */
export interface CropState {
  flip: boolean;
  rotation: RotationDeg;
  boxes: Record<string, SizeCropBox>;
}

export interface UserPresetSize {
  wCm: number;
  hCm: number;
  count: number;
}

export interface UserPreset {
  name: string;
  sizes: UserPresetSize[];
}

export type Orientation = 'portrait' | 'landscape';

export type ColorMode = 'color' | 'grayscale';

/** Sheet PNG and PDF raster resolution. Native fits the sheet long edge
 *  to the loaded photo long edge. */
export type ExportResolution = 150 | 300 | 600 | 'native';

export interface Settings {
  lang: Lang;
  paperPreset: PaperPresetKey;
  orientation: Orientation;
  colorMode: ColorMode;
  sidebarWidth: number;
  previewZoom: number;
  customWMM: number;
  customHMM: number;
  marginMM: number;
  gapMM: number;
  guides: boolean;
  gapGuides: boolean;
  /** True packs mixed sizes together, false keeps one size per row group. */
  optimizePacking: boolean;
  whiteBg: boolean;
  exportResolution: ExportResolution;
  backgroundColor: string; // Background color for photo tiles (hex string)
  backgroundMode: string; // 'white' | 'red' | 'blue' | 'custom'
  sizes: PhotoSize[];
  userPresets: UserPreset[];
  crop: CropState;
}

export interface LoadedImage {
  img: HTMLImageElement;
  url: string;
  name: string;
}
