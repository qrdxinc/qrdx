// How Generate's copy names each QR Sekai ground (components/scene/
// generated/world-vocab.ts GROUND_IDS): en.json's can't-draw line and the
// docs page use these words. Typed against GroundId, so a new ground fails
// the typecheck and the tests that use it until it's named.
import type { GroundId } from "@/components/scene/generated/world-vocab";

export const GROUND_NAMES: Record<GroundId, string> = {
  dish: "a pizza",
  cake: "a cake",
  tray: "a tray of chai",
  square: "a town square",
  garden: "a walled flower garden",
  terraces: "a hill village",
  headland: "a seaside headland",
  park: "a city park",
  site: "a rocket launch",
};
