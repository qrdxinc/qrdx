import type { SafetyLevel } from "../catalog";
import type { SceneDefinition } from "../scenes/types";
import type { SceneSpec } from "./spec";
import { worldScene } from "./world-adapter";

// THE one function Generate still needs (generate spec, section 2, "The
// adapter"; lane G1 phase B): a generated scene's spec turned into a scene
// drawn with the kit the scenes page ships with. Everything else (the
// section, "Your scenes", the share links, the page's local check and the
// server's scan check) calls it through ./adapter.ts `generatedScene`.
//
// It draws a generated scene as a QR Sekai scene, built from the live
// scenes' own parts on the island kit (./world-adapter.ts). Were it null
// again:
// - ./adapter.ts `generatedScene` throws GeneratedSceneNotBuiltError;
// - lib/scenes/scene-check.ts has no scan check, so the server answers
//   "not offered" (GET /api/scenes/allowance `available: false`, POST
//   /api/scenes/generate 503) and the page shows nothing for Generate;
// - the scenes page's JSON-LD names no Generate feature.
// Nothing stands in for it: no other scene is drawn in its place.
//
// What the function must do (tests/scene/generated-adapter.test.ts,
// generated-fuzz.test.ts and generated-ladder.test.ts check it, beside the
// kit's own picture tests):
// - return a SceneDefinition whose `build` is pure for its arguments: the
//   same spec, safety level, link and seed give the same picture, in a
//   browser and in Node without a DOM (scenes/parts.ts and scenes/tile.ts
//   leave canvas textures blank without one; ./top-raster.ts draws it);
// - name its palettes by their place in the spec, `p0`, `p1`, `p2`: the
//   page and the scan check pass those to `build`'s `choice.colour` and to
//   the built group's `userData.applyOptions({ colour, light })`, which
//   recolours in place (no rebuild);
// - draw `safety` as the ladder says (./world-adapter.ts): 0 as the spec
//   says; 1 every light rectangle the ground's flattest light part; 2 and
//   every dark rectangle its live scene's most-used dark part; 3 the live
//   scene's island as plain as it gets (its own eye, no landmark, nothing
//   borrowed), which must pass the scan check for every spec (a failure
//   there is a bug);
// - keep the dark modules dark and the light ones light from straight
//   above (the faced view) for every palette, as the live scenes do (the
//   island kit's TOP_DARK and TOP_PALE), and turn only the camera (the
//   stage's island turn): no `userData.onTurn`;
// - stand on the ground, never in the sky (only the castle floats), with
//   one landmark at most, in the middle, and plain eyes.
// It may ignore the frame (`choice.frame` is "fine"); the page offers day,
// golden and night (catalog.ts `generatedChoice`), and the server's scan
// check holds each (./scan-bars.ts SCAN_LIGHTS).
// lib/scenes/config.ts SCENE_KIT names the kit it draws with.

/** Turns a generated scene's spec into a scene at a safety level. */
export type GeneratedSceneAdapter = (
  spec: SceneSpec,
  safety: SafetyLevel,
) => SceneDefinition;

/** The kit's adapter: QR Sekai's island, from the live scenes' parts. */
export const sceneKitAdapter: GeneratedSceneAdapter | null = worldScene;
