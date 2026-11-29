// The module finishes added in the November 2026 styles round (qrdx
// module-finish.ts): the Finish row tags them "New" until the batch's date
// passes.
import type { NewBatch } from "./index";

export const NEW_FINISHES: readonly NewBatch[] = [
  {
    ids: ["gloss", "clay", "keycap", "studs", "blocks"],
    until: "2026-12-31",
  },
];
