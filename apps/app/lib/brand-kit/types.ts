export const SCAN_SCORE_MODES = ["block", "warn"] as const;
export type ScanScoreMode = (typeof SCAN_SCORE_MODES)[number];

/** Approved swatches of a workspace Brand Kit. Hex colors, lowercase. */
export interface WorkspaceBrandKitColors {
  foreground: string[];
  background: string[];
  accent: string[];
}

/** One logo in a workspace Brand Kit library. */
export interface WorkspaceBrandKitLogo {
  id: string;
  name: string;
  /** Image data URL (PNG, JPEG, WebP or SVG). */
  dataUrl: string;
}

/** Frame label faces the engine draws (qrdx FRAME_FONTS). */
export const BRAND_KIT_FONTS = ["sans", "serif", "mono"] as const;
export type BrandKitFont = (typeof BRAND_KIT_FONTS)[number];

export const MAX_BRAND_COLORS = 24;
export const MAX_BRAND_LOGOS = 12;
export const MAX_BRAND_LOGO_CHARS = 280_000;
export const MIN_SCAN_SCORE = 0;
export const MAX_SCAN_SCORE = 100;

/** Empty kit: no approved lists, no lock, no scan-score threshold. */
export interface WorkspaceBrandKit {
  colors: WorkspaceBrandKitColors;
  logos: WorkspaceBrandKitLogo[];
  fonts: BrandKitFont[];
  frames: string[];
  defaultFrame: string | null;
  lockDesign: boolean;
  minScanScore: number | null;
  scanScoreMode: ScanScoreMode;
}

export const EMPTY_BRAND_KIT: WorkspaceBrandKit = {
  colors: { foreground: [], background: [], accent: [] },
  logos: [],
  fonts: [],
  frames: [],
  defaultFrame: null,
  lockDesign: false,
  minScanScore: null,
  scanScoreMode: "block",
};

/** What the editor and download dialogs need, plus whether this role is locked. */
export interface WorkspaceBrandPolicy extends WorkspaceBrandKit {
  /** True when lockDesign is on and the role cannot manage the kit. */
  locked: boolean;
  canManage: boolean;
}

export const EMPTY_BRAND_POLICY: WorkspaceBrandPolicy = {
  ...EMPTY_BRAND_KIT,
  locked: false,
  canManage: false,
};
