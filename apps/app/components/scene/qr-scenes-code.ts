// The engine's download helpers on their own, for the /sekai page's
// dynamic import (components/scene/qr-scenes-tool.tsx): a dynamic import of
// "qrdx" itself would load the whole package namespace, the official frame
// library included (lib/qrdx-lazy/* follow the same pattern).
import type { QRProps } from "qrdx/types";

export { downloadFile, getQRCodeDataUrl } from "qrdx/core";

/**
 * The plain code for a scene's link: square modules, black on white, with
 * the standard four-module quiet zone, at level H like the scene
 * (components/scene/matrix.ts).
 */
export function plainCodeProps(link: string): QRProps {
  return {
    value: link,
    level: "H",
    margin: 4,
    fgColor: "#000000",
    bgColor: "#ffffff",
    bodyPattern: "square",
    cornerEyePattern: "square",
    cornerEyeDotPattern: "square",
  };
}
