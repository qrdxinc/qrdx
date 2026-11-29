// Decorative, pointer-reactive effects. All are aria-hidden, neutral
// (foreground-tinted), static on touch and with reduced motion, and only
// animate while on screen and while something is moving.
// biome-ignore-all lint/performance/noBarrelFile: tiny public API for the effects

export { AsciiDivider } from "./ascii-divider";
export {
  AsciiField,
  type AsciiFieldVariant,
  type AsciiVariant,
} from "./ascii-field";
export { AsciiFrames, type FrameSource } from "./ascii-frames";
export { AsciiQr } from "./ascii-qr";
export { Aurora } from "./aurora";
export { Backdrop } from "./backdrop";
export type { FrameSet, FrameStill } from "./frames";
export { Grain } from "./grain";
export { GridLines } from "./grid-lines";
export { MeshGradient } from "./mesh-gradient";
export { QRDX_QR_H, QRDX_QR_L, QRDX_QR_M } from "./qr-matrix";
export { RadialHalo } from "./radial-halo";
export { SpotlightCard } from "./spotlight-card";
