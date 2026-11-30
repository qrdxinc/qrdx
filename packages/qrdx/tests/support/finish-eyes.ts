/** biome-ignore-all lint/style/noMagicNumbers: decode sizes under test */
// Shared by tests/catalog-finish-eyes-*.test.ts (one file per finish, so
// Vitest reads the finishes in parallel): every finish with every eye frame
// and every eye centre the catalogue offers, on plain dots and on a palette,
// read by jsQR and by ZXing through the camera model at 4, 6 and 9 px per
// module. A finish may not lose a read the flat eyes have: each miss is
// checked against the same eyes drawn flat, so the few pairs that miss flat
// (support/known-issues.ts) don't count against the finish, and nothing
// else is excused. Eye shapes a finish can't read on stay flat under it
// (FLAT_EYE_FRAMES / FLAT_EYE_CENTRES in src/eye-finish.tsx); the tests read
// them too, so a listed shape that would read is caught as well.
import type { ModuleFinish, QRProps } from "../../types";
import { CORNER_EYE_DOT_PATTERNS } from "../../types/corner-dot";
import { CORNER_EYE_PATTERNS } from "../../types/corner-eye";
import { PALETTE_PRESETS } from "../../types/palettes";
import { VALUE } from "./catalog";
import { capture, PHONE_MODULE_SIZES } from "./qr";
import { cameraRender, decodeZXing } from "./sharp-capture";

export type DrawnFinish = Exclude<ModuleFinish, "flat">;

const spectrum = PALETTE_PRESETS.find((preset) => preset.id === "spectrum");

/** The dots the eyes are read with: plain, and a palette one colour a dot. */
export const EYE_LOOKS: { name: string; props: Partial<QRProps> }[] = [
  { name: "plain dots", props: { bodyPattern: "square" } },
  {
    name: "a palette",
    props: {
      bodyPattern: "square",
      fgColor: {
        type: "palette",
        colors: [...(spectrum?.colors ?? [])],
        mode: "modules",
      },
    },
  },
];

const style = (
  frame: (typeof CORNER_EYE_PATTERNS)[number],
  centre: (typeof CORNER_EYE_DOT_PATTERNS)[number],
  look: Partial<QRProps>,
  finish?: DrawnFinish
): QRProps => ({
  value: VALUE,
  size: 256,
  level: "M",
  ...look,
  cornerEyePattern: frame,
  cornerEyeDotPattern: centre,
  ...(finish && { finish }),
});

/** "jsQR@6" / "ZXing@6" for every camera-model read of `props` that works. */
async function reads(props: QRProps): Promise<Set<string>> {
  const out = new Set<string>();
  for (const modulePx of PHONE_MODULE_SIZES) {
    if (capture(props, { modulePx }) === VALUE) {
      out.add(`jsQR@${modulePx}`);
    }
    if ((await decodeZXing(cameraRender(props, modulePx))) === VALUE) {
      out.add(`ZXing@${modulePx}`);
    }
  }
  return out;
}

const ALL_READS = PHONE_MODULE_SIZES.flatMap((modulePx) => [
  `jsQR@${modulePx}`,
  `ZXing@${modulePx}`,
]);

/**
 * The reads `finish` loses on eyes of `frame` with every centre, plain and
 * on a palette: each read the finished code misses that the flat code
 * makes, as "<centre> centre, <look>: jsQR@4".
 */
export async function eyeReadsLost(
  finish: DrawnFinish,
  frame: (typeof CORNER_EYE_PATTERNS)[number]
): Promise<string[]> {
  const lost: string[] = [];
  for (const look of EYE_LOOKS) {
    for (const centre of CORNER_EYE_DOT_PATTERNS) {
      const finished = await reads(style(frame, centre, look.props, finish));
      if (finished.size === ALL_READS.length) {
        continue;
      }
      // Only on a miss: the flat eyes, read the same way
      const flat = await reads(style(frame, centre, look.props));
      for (const read of flat) {
        if (!finished.has(read)) {
          lost.push(`${centre} centre, ${look.name}: ${read}`);
        }
      }
    }
  }
  return lost;
}

export { CORNER_EYE_PATTERNS as EYE_FRAMES };
