// The keycap finish on the finder eyes (src/eye-finish.tsx): every eye frame
// with every eye centre, on plain dots and on a palette, and every frame
// and centre in more colours, read by jsQR and ZXing through the camera
// model. Finishing the eyes may not lose a read the same code makes with
// flat eyes; the misses the dot finish has against an all-flat code are
// pinned exactly (support/finish-eyes.ts has the bar and the reasons).
import { describe, expect, it } from "vitest";
import {
  DOT_FINISH_MISSES,
  EYE_FRAMES,
  eyeConditionReadsLost,
  eyeReadsLost,
} from "./support/finish-eyes";

describe("keycap on every eye frame and centre", () => {
  it.each(EYE_FRAMES)(
    "%s frames, with every centre: no read lost",
    async (frame) => {
      const { lostToEyes, lostToFinish } = await eyeReadsLost("keycap", frame);
      expect(lostToEyes, "reads lost to keycap on the eyes").toEqual([]);
      expect(lostToFinish, "the dot finish's misses").toEqual(
        DOT_FINISH_MISSES.keycap.filter((miss) =>
          miss.startsWith(`${frame} frame,`)
        )
      );
    },
    300_000
  );

  it("every frame and centre in more colours: no read lost", async () => {
    expect(await eyeConditionReadsLost("keycap")).toEqual([]);
  }, 600_000);
});
