// The studs finish on the finder eyes (src/eye-finish.tsx): every eye frame
// with every eye centre, on plain dots and on a palette, and every frame
// and centre in more colours, read by jsQR and ZXing through the camera
// model. The finished code may not lose a read the same code makes drawn
// flat, nor one it makes with flat eyes (support/finish-eyes.ts has the
// bar).
import { describe, expect, it } from "vitest";
import {
  EYE_FRAMES,
  eyeConditionReadsLost,
  eyeReadsLost,
} from "./support/finish-eyes";

describe("studs on every eye frame and centre", () => {
  it.each(EYE_FRAMES)(
    "%s frames, with every centre: no read lost",
    async (frame) => {
      const { lostToEyes, lostToFinish } = await eyeReadsLost("studs", frame);
      expect(lostToEyes, "reads lost to studs on the eyes").toEqual([]);
      expect(lostToFinish, "reads lost to studs").toEqual([]);
    },
    300_000
  );

  it("every frame and centre in more colours: no read lost", async () => {
    expect(await eyeConditionReadsLost("studs")).toEqual([]);
  }, 600_000);
});
