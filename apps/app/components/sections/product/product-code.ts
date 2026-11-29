import { getQRModuleCount } from "qrdx";
import type { ErrorLevel, QRProps } from "qrdx/types";
import { easterEggUrl } from "@/lib/easter-eggs";

// The one code the /dynamic-qr-code demos print (printed-once-demo.tsx,
// scan-landing-demo.tsx): a real link to one of QRdx's own /m pages, drawn by
// the engine. It is encoded at exactly M (the encoder would otherwise raise
// the level when the data still fits), so the fact the page writes beside it,
// "25×25 · M", is what a scanner reads. Light-on-dark modules on white paper:
// the printed sticker, not the page's theme.

/** The printed code's props for the renderer, before its size. */
export const PRINTED_CODE = {
  value: easterEggUrl("menu"),
  level: "M",
  exactLevel: true,
  margin: 0,
  bgColor: "#ffffff",
  fgColor: "#111111",
  eyeColor: "#111111",
  dotColor: "#111111",
} as const satisfies Partial<QRProps> & { level: ErrorLevel };

/** The host of the demo's link, the way a phone's address bar shows it. */
export const PRINTED_HOST = new URL(PRINTED_CODE.value).host;

/**
 * "25×25 · M": modules across the symbol (no quiet zone) and the level it is
 * encoded at. True by construction: the count comes from the same encoder
 * that draws the code, at the exact level the code is drawn at.
 */
export function symbolFact(
  code: Pick<QRProps, "value" | "shape"> & {
    level: ErrorLevel;
    exactLevel: true;
  },
): string {
  const modules = getQRModuleCount({ ...code, margin: 0 });
  return `${modules}×${modules} · ${code.level}`;
}

/** "29×29": modules across a symbol whose level the encoder may have raised. */
export function symbolSize(
  code: Pick<QRProps, "value" | "level" | "shape">,
): string {
  const modules = getQRModuleCount({ ...code, margin: 0 });
  return `${modules}×${modules}`;
}
