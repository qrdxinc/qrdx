// The blocks finish on the finder eyes (src/eye-finish.tsx): every eye frame
// with every eye centre, on plain dots and on a palette, loses no read the
// flat eyes make (jsQR and ZXing through the camera model; the bar and the
// conditions are in support/finish-eyes.ts, shared by one file per finish).
import { describe, expect, it } from "vitest";
import { EYE_FRAMES, eyeReadsLost } from "./support/finish-eyes";

describe("blocks on every eye frame and centre", () => {
  it.each(EYE_FRAMES)(
    "%s frames, with every centre: no read lost",
    async (frame) => {
      expect(await eyeReadsLost("blocks", frame), "reads lost to blocks").toEqual([]);
    },
    300_000
  );
});
