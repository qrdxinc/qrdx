import { QRCodeSVG } from "qrdx";
import { QR_DEFAULTS } from "@/lib/qr-image-url";
import { ART_MODE_EXAMPLES_TEXT } from "./art-mode-examples-data";

// The plain code every AI art example on /ai/art was painted from: the page's
// own address, black on white, level H with a wide quiet zone, as the art
// pipeline draws it first (the page's "How AI QR art works"). Drawn once on
// the server as a symbol; the pictures that show it <use> it.

export const ART_CODE_ID = "qx-art-code";
const SIZE = 512;
/** Module rows across it (29 modules at level H, a quiet zone of 4). */
export const ART_CODE_ROWS = 37;

export function ArtCodeSymbol() {
  return (
    <svg aria-hidden className="qx-symbols" height="0" width="0">
      <symbol id={ART_CODE_ID} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <QRCodeSVG
          bgColor="#ffffff"
          bodyPattern={QR_DEFAULTS.body}
          cornerEyeDotPattern={QR_DEFAULTS.dot}
          cornerEyePattern={QR_DEFAULTS.eye}
          fgColor="#000000"
          level="H"
          margin={4}
          size={SIZE}
          value={ART_MODE_EXAMPLES_TEXT}
        />
      </symbol>
    </svg>
  );
}

/** The plain code where it's needed (the symbol must be on the page). */
export function ArtCode({ className }: { className?: string }) {
  return (
    <svg aria-hidden className={className} viewBox={`0 0 ${SIZE} ${SIZE}`}>
      <use href={`#${ART_CODE_ID}`} />
    </svg>
  );
}
