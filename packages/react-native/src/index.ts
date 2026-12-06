/** biome-ignore-all lint/performance/noBarrelFile: the package's entry */
// @qrdx/react-native: QR codes for React Native and Expo. <QRCode> draws
// with qrdx's engine (qrdx/core) through react-native-svg, so every style
// the web draws is drawn here too. The engine's string and catalogue helpers
// that work without a DOM are re-exported, so one import covers an app.

export type {
  AngularGradient,
  AnyQRFrame,
  BodyPattern,
  ColorConfig,
  CornerEyeDotPattern,
  CornerEyePattern,
  ErrorLevel,
  EyeColors,
  EyeGradientSpan,
  EyeShapes,
  FrameSpec,
  FrameStyle,
  ImagePaint,
  ImageSettings,
  LinearGradient,
  LogoOptions,
  ModuleFinish,
  PalettePaint,
  QRArt,
  QRCodeShape,
  QRFrame,
  QRHalo,
  QRProps,
  QRShadow,
  QRSVGOptions,
  RadialGradient,
} from "qrdx/core";
// The engine's helpers that need no DOM: the code as SVG markup, the logo
// API resolved, the module count, and the style catalogues for pickers.
export {
  BODY_PATTERN,
  BUILT_IN_FRAMES,
  CORNER_EYE_DOT_PATTERNS,
  CORNER_EYE_PATTERNS,
  createQRArtImage,
  createQRSilhouette,
  DEFAULT_SIZE,
  FRAME_STYLES,
  getOfficialFrame,
  getQRModuleCount,
  MODULE_FINISHES,
  OFFICIAL_FRAME_INDEX,
  PALETTE_MODES,
  PALETTE_PRESETS,
  QR_SHAPES,
  resolveQRCodeProps,
  toSVGString,
} from "qrdx/core";
export {
  createHandle,
  QRCode,
  type QRCodeDesignProps,
  type QRCodeHandle,
  type QRCodePNGOptions,
  type QRCodeProps,
} from "./qr-code";
export {
  nativeFontFamily,
  SVG_COMPONENTS,
  type SVGNode,
  toElement,
  toProps,
  toSVGNodes,
  viewportTransform,
} from "./svg-tree";
