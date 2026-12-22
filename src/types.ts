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

export interface CropInsets {
  /** Fraction of the rotated image width/height trimmed from each side, 0 to 0.45 */
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * One global crop for the whole photo, shared by every output size.
 * The base image is the original after rotation, flip, and edge insets.
 * Zoom and pan then cover-fit that base into each tile aspect ratio.
 */
export interface CropState {
  zoom: number;
  /** 0..1 fraction of the overflow the image is panned across */
  fx: number;
  fy: number;
  flip: boolean;
  rotation: RotationDeg;
  insets: CropInsets;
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
  whiteBg: boolean;
  sizes: PhotoSize[];
  userPresets: UserPreset[];
  crop: CropState;
}

export interface LoadedImage {
  img: HTMLImageElement;
  url: string;
  name: string;
}
