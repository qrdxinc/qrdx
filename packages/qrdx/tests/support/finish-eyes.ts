/** biome-ignore-all lint/style/noMagicNumbers: decode sizes under test */
// Shared by tests/catalog-finish-eyes-*.test.ts (one file per finish, so
// Vitest reads the finishes in parallel): every finish with every eye frame
// and every eye centre the catalogue offers, on plain dots and on a
// palette, read by jsQR and ZXing through the camera model at 4, 6 and 9 px
// per module.
//
// The bar: finishing the eyes loses no read. Each miss is checked against
// the same code with its eyes drawn flat (as every finished code drew them
// before 30 Nov 2026), and the finished eyes must read everything that
// does. Eye shapes a finish lost reads on stay flat under it (FLAT_EYE_FRAMES
// and FLAT_EYE_CENTRES in src/eye-finish.tsx); they're read here too.
//
// Against the code drawn entirely flat, gloss, clay and blocks miss
// nothing. Keycap (which keeps the eyes flat) and studs, on the dots, miss
// a few reads of marginal pairs (a sharp-cornered centre in a round or
// pointed frame, the cushion frame's rounded-triangle centre) with flat
// eyes: dot finish misses that predate the eye finish (module finishes went
// live 29 Nov 2026). They're pinned exactly in DOT_FINISH_MISSES: each is a miss with
// flat eyes too (the eye bar above proves it), a new miss fails the test,
// and so does one that goes away until it's taken off the list.

import { DEFAULT_MARGIN } from "../../src/constants";
import { FLAT_EYE_CENTRES, FLAT_EYE_FRAMES } from "../../src/eye-finish";
import type { ModuleFinish, QRProps } from "../../types";
import { CORNER_EYE_DOT_PATTERNS } from "../../types/corner-dot";
import { CORNER_EYE_PATTERNS } from "../../types/corner-eye";
import { PALETTE_PRESETS } from "../../types/palettes";
import { VALUE } from "./catalog";
import { PHONE_MODULE_SIZES, renderSvg, symbolSize } from "./qr";
import { decodeQR, rasterizeSvg, simulateCamera } from "./raster";
import { decodeZXing } from "./sharp-capture";

export type DrawnFinish = Exclude<ModuleFinish, "flat">;
type Frame = (typeof CORNER_EYE_PATTERNS)[number];
type Centre = (typeof CORNER_EYE_DOT_PATTERNS)[number];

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

/** More colours, read with every frame (circle centre) and every centre. */
export const EYE_CONDITIONS: {
  name: string;
  props: Partial<QRProps>;
  page?: string;
}[] = [
  { name: "mid-tone", props: { fgColor: "#7c3aed" } },
  {
    name: "light on dark",
    props: { margin: 4, fgColor: "#ffffff", bgColor: "#111827" },
    page: "#111827",
  },
  {
    name: "brand colours",
    props: {
      fgColor: "#1e3a8a",
      bgColor: "#fef3c7",
      eyeColor: "#7c2d12",
      dotColor: "#166534",
    },
  },
  {
    name: "gradient eyes",
    props: {
      eyeColor: {
        type: "linear",
        angle: 45,
        stops: [
          { color: "#1d4ed8", offset: 0 },
          { color: "#7c3aed", offset: 100 },
        ],
      },
      dotColor: "#be123c",
    },
  },
];

const READS = PHONE_MODULE_SIZES.flatMap((modulePx) => [
  `jsQR@${modulePx}`,
  `ZXing@${modulePx}`,
]);

/**
 * Every camera-model read of `props` that works ("jsQR@6", "ZXing@6"),
 * drawn as `svg` (by default, as the renderer draws `props` now).
 */
export async function cameraReads(
  props: QRProps,
  page = "#ffffff",
  svg = renderSvg(props)
): Promise<Set<string>> {
  const modules =
    symbolSize(props.value, props.level) + 2 * (props.margin ?? DEFAULT_MARGIN);
  const out = new Set<string>();
  for (const modulePx of PHONE_MODULE_SIZES) {
    const image = simulateCamera(
      rasterizeSvg(svg, {
        width: modules * modulePx,
        pad: 4 * modulePx,
        background: page,
      }),
      modulePx
    );
    if (decodeQR(image) === VALUE) {
      out.add(`jsQR@${modulePx}`);
    }
    if ((await decodeZXing(image)) === VALUE) {
      out.add(`ZXing@${modulePx}`);
    }
  }
  return out;
}

/**
 * Runs `draw` with `finish` drawn on the dots only, the eyes flat: what the
 * renderer drew before the finish covered the eyes.
 */
export function withFlatEyes<T>(finish: DrawnFinish, draw: () => T): T {
  const frames = FLAT_EYE_FRAMES as Record<DrawnFinish, readonly string[]>;
  const centres = FLAT_EYE_CENTRES as Record<DrawnFinish, readonly string[]>;
  const [ownFrames, ownCentres] = [frames[finish], centres[finish]];
  frames[finish] = CORNER_EYE_PATTERNS;
  centres[finish] = CORNER_EYE_DOT_PATTERNS;
  try {
    return draw();
  } finally {
    frames[finish] = ownFrames;
    centres[finish] = ownCentres;
  }
}

export const eyeStyle = (
  frame: Frame,
  centre: Centre,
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

/**
 * One frame with every centre, plain and on a palette: `lostToEyes`, the
 * reads the finished eyes miss that the same code with flat eyes makes
 * (must be none), and `lostToFinish`, every read the finished code misses
 * that the flat code makes ("<frame> frame, <centre> centre, <look>:
 * jsQR@4"), to compare with DOT_FINISH_MISSES.
 */
export async function eyeReadsLost(
  finish: DrawnFinish,
  frame: Frame
): Promise<{ lostToEyes: string[]; lostToFinish: string[] }> {
  const lostToEyes: string[] = [];
  const lostToFinish: string[] = [];
  for (const look of EYE_LOOKS) {
    for (const centre of CORNER_EYE_DOT_PATTERNS) {
      const props = eyeStyle(frame, centre, look.props, finish);
      const finished = await cameraReads(props);
      if (finished.size === READS.length) {
        continue;
      }
      // Only on a miss: the same code with flat eyes, and all flat
      const flatEyes = await cameraReads(
        props,
        undefined,
        withFlatEyes(finish, () => renderSvg(props))
      );
      const flat = await cameraReads(eyeStyle(frame, centre, look.props));
      const label = `${frame} frame, ${centre} centre, ${look.name}`;
      for (const read of READS) {
        if (flatEyes.has(read) && !finished.has(read)) {
          lostToEyes.push(`${label}: ${read}`);
        }
        if (flat.has(read) && !finished.has(read)) {
          lostToFinish.push(`${label}: ${read}`);
        }
      }
    }
  }
  return { lostToEyes, lostToFinish };
}

/**
 * Under each colour condition, every frame (with a circle centre) and every
 * centre (in a square frame): the reads finished eyes miss that flat eyes
 * make (must be none).
 */
export async function eyeConditionReadsLost(
  finish: DrawnFinish
): Promise<string[]> {
  const pairs: [Frame, Centre][] = [
    ...CORNER_EYE_PATTERNS.map((frame): [Frame, Centre] => [frame, "circle"]),
    ...CORNER_EYE_DOT_PATTERNS.filter((centre) => centre !== "circle").map(
      (centre): [Frame, Centre] => ["square", centre]
    ),
  ];
  const lost: string[] = [];
  for (const condition of EYE_CONDITIONS) {
    for (const [frame, centre] of pairs) {
      const props = eyeStyle(frame, centre, condition.props, finish);
      const finished = await cameraReads(props, condition.page);
      if (finished.size === READS.length) {
        continue;
      }
      const flatEyes = await cameraReads(
        props,
        condition.page,
        withFlatEyes(finish, () => renderSvg(props))
      );
      for (const read of flatEyes) {
        if (!finished.has(read)) {
          lost.push(
            `${frame} frame, ${centre} centre, ${condition.name}: ${read}`
          );
        }
      }
    }
  }
  return lost;
}

/**
 * Reads the dot finish misses against the code drawn all flat, measured 30
 * Nov 2026 (see the header): each is a miss with flat eyes too.
 */
export const DOT_FINISH_MISSES: Record<DrawnFinish, readonly string[]> = {
  gloss: [],
  clay: [],
  keycap: [
    "gear frame, square centre, a palette: jsQR@6",
    "gear frame, diya centre, a palette: jsQR@6",
    "circle frame, square centre, plain dots: ZXing@4",
    "circle frame, message-reverse centre, plain dots: ZXing@4",
    "circle frame, diya centre, plain dots: ZXing@4",
    "circle frame, square centre, a palette: jsQR@6",
    "circle frame, diya centre, a palette: jsQR@6",
    "diya frame, heart centre, a palette: jsQR@6",
    "message frame, square centre, plain dots: ZXing@4",
    "message frame, message-reverse centre, plain dots: ZXing@4",
    "message frame, diya centre, plain dots: ZXing@4",
    "cushion frame, rounded-triangle centre, plain dots: jsQR@4",
    "cushion frame, rounded-triangle centre, a palette: jsQR@4",
  ],
  studs: ["cushion frame, rounded-triangle centre, plain dots: jsQR@4"],
  blocks: [],
};

/** Every eye frame the catalogue offers. */
export const EYE_FRAMES = CORNER_EYE_PATTERNS;
