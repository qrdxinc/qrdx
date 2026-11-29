// The body patterns added after 0.0.67, with eye + centre partners
// (tests/support/new-shapes.ts): each reads every render that the circle,
// square and rounded bodies read with the same partners, sharp (4 to 20 px
// per module, jsQR and ZXing) and through the camera model (4, 6 and 9 px,
// both decoders), the bar the bodies tried after 0.0.57 were held to.
// Through the camera model every body reads with every eye too
// (tests/catalog-body.test.ts).
//
// The stitch got there in two steps (29 Nov 2026, 31 partners): with its
// round caps centred on the module corners it missed 14 renders of its
// own (jsQR, 14 and 20 px: the caps lined every module edge with dark
// discs half a module apart, which jsQR read as finder and alignment
// patterns), 4 with the caps tangent to the corners, and 0 with the
// strokes 0.54 of a module wide. For scale, the catalogue's plus misses
// 12 of its own on the same partners, hexagon 11, heart 16, star 20.
//
// Sample: 10 of the pickable eye + centre pairings that warn for none of
// the bodies (a stride over the catalogue order), plus the defaults (gear
// eyes, circle centre).
import { describe, expect, it as test } from "vitest";
import { CORNER_EYE_DOT_PATTERNS } from "../types/corner-dot";
import { CORNER_EYE_PATTERNS } from "../types/corner-eye";
import { BODY_PATTERN, type BodyPattern } from "../types/image-pattern";
import { newValues } from "./support/catalog";
import {
  missesOfItsOwn,
  type Style,
  stride,
  unflagged,
} from "./support/new-shapes";

const NEW_BODIES = newValues(BODY_PATTERN, "stitch");
const REFERENCES: BodyPattern[] = ["circle", "square", "rounded"];

const pairings = CORNER_EYE_PATTERNS.flatMap((eye) =>
  CORNER_EYE_DOT_PATTERNS.map((dot) => ({ eye, dot }))
).filter(({ eye, dot }) =>
  [...NEW_BODIES, ...REFERENCES].every((body) =>
    unflagged({
      bodyPattern: body,
      cornerEyePattern: eye,
      cornerEyeDotPattern: dot,
    })
  )
);
const PARTNERS = [
  { eye: "gear", dot: "circle" } as const,
  ...stride(pairings, 10),
];

test("the new bodies are the ones added after 0.0.67", () => {
  expect(NEW_BODIES).toEqual(["stitch", "pixel"]);
});

describe.each(NEW_BODIES)("%s body", (body) => {
  test.each(PARTNERS)(
    "with $eye eyes and $dot centres: reads wherever circle, square and rounded do",
    async ({ eye, dot }) => {
      const style = (bodyPattern: BodyPattern): Style => ({
        bodyPattern,
        cornerEyePattern: eye,
        cornerEyeDotPattern: dot,
      });
      expect(await missesOfItsOwn(style(body), REFERENCES.map(style))).toEqual(
        []
      );
    },
    300_000
  );
});
