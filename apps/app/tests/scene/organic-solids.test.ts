import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import { SCENES } from "@/components/scene/scenes";
import { BALLOONS_IDS } from "@/components/scene/scenes/balloons";
import { BEACH_IDS } from "@/components/scene/scenes/beach";
import { BIRYANI_IDS } from "@/components/scene/scenes/biryani";
import { BURGER_IDS } from "@/components/scene/scenes/burger";
import { CAKE_IDS } from "@/components/scene/scenes/cake";
import { CAROUSEL_IDS } from "@/components/scene/scenes/carousel";
import { CHAI_IDS } from "@/components/scene/scenes/chai";
import { DOSA_IDS } from "@/components/scene/scenes/dosa";
import { EID_IDS } from "@/components/scene/scenes/eid";
import { HALLOWEEN_IDS } from "@/components/scene/scenes/halloween";
import { HOLI_IDS } from "@/components/scene/scenes/holi";
import { HOT_AIR_BALLOONS_IDS } from "@/components/scene/scenes/hot-air-balloons";
import { LIGHTHOUSE_IDS } from "@/components/scene/scenes/lighthouse";
import { LOTUS_IDS } from "@/components/scene/scenes/lotus";
import { LUNAR_IDS } from "@/components/scene/scenes/lunar";
import type { PlacedSet } from "@/components/scene/scenes/organic-solids";
import { PONGAL_IDS } from "@/components/scene/scenes/pongal";
import { RAMEN_IDS } from "@/components/scene/scenes/ramen";
import { ROCKET_IDS } from "@/components/scene/scenes/rocket";
import { SAMOSA_IDS } from "@/components/scene/scenes/samosa";
import { SUNFLOWER_IDS } from "@/components/scene/scenes/sunflower";
import { SWEETS_IDS } from "@/components/scene/scenes/sweets";
import { TREASURE_ISLAND_IDS } from "@/components/scene/scenes/treasure-island";
import { VILLAGE_IDS } from "@/components/scene/scenes/village";
import { WEDDING_IDS } from "@/components/scene/scenes/wedding";

// The scenes paint their textures on canvases; in node a blank one will do,
// since this test only reads where the cards and pieces are.
beforeAll(() => {
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

const LINKS = [
  "https://qrdx.dev",
  // The 105-character link the page checks use
  "https://qrdx.dev/scan?ref=holiday-card&utm_source=social&utm_medium=share&utm_campaign=winter-026&lang=fr",
];

/** The furthest a card or piece may stand sideways from its own module, in modules. */
const REACH = 1.5;

/**
 * The organic scenes with solid subjects, each look's choice, and the
 * fewest cards and pieces a look draws: about four fifths of what it draws
 * on the short link (971 in the village, 27 on the samosa tray, 86 round
 * the cake, 36 round the chai, 37 round the biryani, 27 on the dosa's
 * leaf, 34 in and round the ramen, 26 round the burger, 48 on and round
 * the thali of sweets, 80 round the Holi plate, 70 round the Pongal pot,
 * 72 round the Lunar New Year table, 34 on and round the Eid table, 82 in
 * and round the pumpkin patch, 76 in and round the wedding mandap, 364
 * round the lighthouse, 87 under the party balloons, 374 round the
 * carousel, 1,616 on the fields under the hot-air balloons, 560 round the
 * rocket, 387 on the treasure island, 275 on the beach, 325 in the
 * sunflower field and 262 in and round the lotus pond), so a set gone
 * missing drops below it. The sky islands (castle, pizza, Diwali) keep
 * their own rule (island.test.ts).
 */
const SCENES_WITH_SOLIDS = [
  { id: "village", looks: VILLAGE_IDS, fewest: 780 },
  { id: "samosa", looks: SAMOSA_IDS, fewest: 21 },
  { id: "cake", looks: CAKE_IDS, fewest: 68 },
  { id: "chai", looks: CHAI_IDS, fewest: 28 },
  { id: "biryani", looks: BIRYANI_IDS, fewest: 29 },
  { id: "dosa", looks: DOSA_IDS, fewest: 21 },
  { id: "ramen", looks: RAMEN_IDS, fewest: 27 },
  { id: "burger", looks: BURGER_IDS, fewest: 20 },
  { id: "sweets", looks: SWEETS_IDS, fewest: 38 },
  { id: "holi", looks: HOLI_IDS, fewest: 64 },
  { id: "pongal", looks: PONGAL_IDS, fewest: 56 },
  { id: "lunar", looks: LUNAR_IDS, fewest: 58 },
  { id: "eid", looks: EID_IDS, fewest: 27 },
  { id: "halloween", looks: HALLOWEEN_IDS, fewest: 66 },
  { id: "wedding", looks: WEDDING_IDS, fewest: 61 },
  { id: "lighthouse", looks: LIGHTHOUSE_IDS, fewest: 290 },
  { id: "balloons", looks: BALLOONS_IDS, fewest: 70 },
  { id: "carousel", looks: CAROUSEL_IDS, fewest: 300 },
  { id: "hot-air-balloons", looks: HOT_AIR_BALLOONS_IDS, fewest: 1290 },
  { id: "rocket", looks: ROCKET_IDS, fewest: 450 },
  { id: "treasure-island", looks: TREASURE_ISLAND_IDS, fewest: 310 },
  { id: "beach", looks: BEACH_IDS, fewest: 220 },
  { id: "sunflower", looks: SUNFLOWER_IDS, fewest: 260 },
  { id: "lotus", looks: LOTUS_IDS, fewest: 210 },
] as const;

for (const { id, looks, fewest } of SCENES_WITH_SOLIDS) {
  describe(`the ${id} scene's cards and pieces`, () => {
    for (const link of LINKS) {
      it(`keeps every card and piece by its own dark module through the whole turn (${link.length} chars)`, () => {
        const { dark, size } = getSceneMatrix(link);
        const scene = SCENES[id];
        const rand = createRandom(seedFrom(`${id}:${link}`));
        const group = scene.build({
          blocks: partitionDark(dark, scene.limits, rand),
          choice: { colour: looks[0], frame: "plain", light: "day" },
          dark,
          rand,
          size,
        });
        const at = new THREE.Vector3();
        for (const look of looks) {
          const sets: PlacedSet[] = group.userData.pieceSets(look);
          expect(sets.length, look).toBeGreaterThan(0);
          let placed = 0;
          let furthest = 0;
          for (const set of sets) {
            for (const [i, pose] of set.poses.entries()) {
              placed += 1;
              const [hx, hz] = pose.home;
              // Its module is a dark one
              const x = Math.floor(hx + size / 2);
              const y = Math.floor(hz + size / 2);
              expect(dark[y]?.[x], `${look} ${i} home`).toBe(true);
              for (let step = 0; step <= 10; step++) {
                set.at(i, step / 10, at);
                furthest = Math.max(furthest, Math.hypot(at.x - hx, at.z - hz));
              }
              // Facing you, it lies over its module's middle
              set.at(i, 1, at);
              expect(Math.hypot(at.x - hx, at.z - hz)).toBeLessThan(1e-6);
              expect(at.y).toBeLessThan(0.1);
            }
          }
          expect(placed, look).toBeGreaterThanOrEqual(fewest);
          expect(furthest, `${look}: furthest sideways`).toBeLessThanOrEqual(
            REACH,
          );
        }
      });
    }

    it("counts its accents for each look", () => {
      const link = LINKS[0] as string;
      const { dark, size } = getSceneMatrix(link);
      const scene = SCENES[id];
      const rand = createRandom(seedFrom(`${id}:${link}`));
      const group = scene.build({
        blocks: partitionDark(dark, scene.limits, rand),
        choice: { colour: looks[0], frame: "plain", light: "day" },
        dark,
        rand,
        size,
      });
      for (const look of looks) {
        group.userData.applyOptions({ colour: look });
        expect(group.userData.accentCount, look).toBeGreaterThanOrEqual(1);
      }
    });
  });
}
