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

export interface CropState {
  zoom: number;
  /** 0..1 fraction of the overflow the image is panned across */
  fx: number;
  fy: number;
  flip: boolean;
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
  crops: Record<string, CropState>;
  activeCropSizeId: string | null;
}

export interface LoadedImage {
  img: HTMLImageElement;
  url: string;
  name: string;
}
