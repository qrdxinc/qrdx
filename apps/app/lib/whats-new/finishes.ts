// The module finishes added in the November 2026 styles round (qrdx
// module-finish.ts): the Dots section's Finish row carries one "New" tag
// beside its label until the batch's date passes.
import type { NewBatch } from "./index";

export const NEW_FINISHES: readonly NewBatch[] = [
  { ids: ["finish"], until: "2026-12-31" },
];
