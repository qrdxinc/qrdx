import type { SafetyLevel } from "../catalog";
import type { SceneDefinition } from "../scenes/types";
import { organicAdapter } from "./organic-adapter";
import type { SceneSpec } from "./spec";

// THE one function Generate still needs (generate spec, section 2, "The
// adapter"; lane G1 phase B): a generated scene's spec turned into a scene
// drawn with the kit the scenes page ships with. Everything else (the
// section, "Your scenes", the share links, the page's local check and the
// server's scan check) calls it through ./adapter.ts `generatedScene`.
//
// Phase B wrote it for the organic look (./organic-adapter.ts). Were it null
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
// - draw `safety` as the ladder says: 0 as the spec says; 1 reach × 0.85 and
//   shapes shrunk to fit; 2 no shapes on light modules, accents halved, lift
//   0; 3 no shapes, accents or topper, heights only (the plainest picture,
//   which must pass the scan check for every spec; a failure there is a bug);
// - keep the dark modules dark and the light ones light from straight
//   above (the faced view) for every palette, as the kit's built-in scenes
//   do, and set `userData.onTurn(t)` like them;
// - be a calm scene (`hero.calm: true`): the stage's one light, no stage
//   sky. One change from the first draft of this contract: the organic
//   look's scenes bring their own air (a season's snow, petals, leaves,
//   rain, fireflies), so a generated scene in that look does too, with
//   motion on only (`userData.effects`; none with reduced motion, and none
//   in the picture from straight above).
// It may ignore the frame (`choice.frame` is "fine") and the light (Day).
// lib/scenes/config.ts SCENE_KIT names the kit it draws with.

/** Turns a generated scene's spec into a scene at a safety level. */
export type GeneratedSceneAdapter = (
  spec: SceneSpec,
  safety: SafetyLevel,
) => SceneDefinition;

/** The kit's adapter: the organic look's. */
export const sceneKitAdapter: GeneratedSceneAdapter | null = organicAdapter;
