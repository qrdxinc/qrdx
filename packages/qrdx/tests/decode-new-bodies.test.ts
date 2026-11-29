// The body patterns added after 0.0.67, with eye + centre partners
// (tests/support/new-shapes.ts): each reads every render of its reference
// bodies, sharp (4 to 20 px per module, jsQR and ZXing) and through the
// camera model (4, 6 and 9 px, both decoders), with the same partners.
//
// References: `pixel` merges full-size tiles, so it is held to the circle,
// square and rounded bodies, like the bodies tried after 0.0.57. `stitch`
// is a bold cross with light notches on every module's centre row and
// column, like the catalogue's plus, star and heart: jsQR misses some of
// their 14 and 20 px sharp renders (measured 29 Nov 2026: 12, 20 and 16
// renders of their own over 31 partners; stitch 14, circle, square and
// rounded 0), so stitch is held to those three. Through the camera model
// every body reads with every eye (tests/catalog-body.test.ts).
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
const REFERENCES: Record<(typeof NEW_BODIES)[number], BodyPattern[]> = {
  stitch: ["plus", "star", "heart"],
  pixel: ["circle", "square", "rounded"],
};

const pairings = CORNER_EYE_PATTERNS.flatMap((eye) =>
  CORNER_EYE_DOT_PATTERNS.map((dot) => ({ eye, dot }))
).filter(({ eye, dot }) =>
  [...NEW_BODIES, ...Object.values(REFERENCES).flat()].every((body) =>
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
  const references = REFERENCES[body];
  test.each(PARTNERS)(
    `with $eye eyes and $dot centres: reads wherever ${references.join(", ")} do`,
    async ({ eye, dot }) => {
      const style = (bodyPattern: BodyPattern): Style => ({
        bodyPattern,
        cornerEyePattern: eye,
        cornerEyeDotPattern: dot,
      });
      expect(await missesOfItsOwn(style(body), references.map(style))).toEqual(
        []
      );
    },
    300_000
  );
});
