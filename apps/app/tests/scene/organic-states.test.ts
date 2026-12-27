import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import { SCENES } from "@/components/scene/scenes";
import { BACKWATERS_IDS } from "@/components/scene/scenes/backwaters";
import { GOA_IDS } from "@/components/scene/scenes/goa";
import { GUJARAT_IDS } from "@/components/scene/scenes/gujarat";
import type { PlacedSet } from "@/components/scene/scenes/organic-solids";
import { PUNJAB_IDS } from "@/components/scene/scenes/punjab";
import { RAJASTHAN_IDS } from "@/components/scene/scenes/rajasthan";
import { TAMIL_NADU_IDS } from "@/components/scene/scenes/tamil-nadu";
import { WEST_BENGAL_IDS } from "@/components/scene/scenes/west-bengal";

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
 * The Indian states rebuilt in the organic look, each look's choice, and
 * the fewest cards and pieces a look draws: about four fifths of what it
 * draws on the short link (226 pads, flowers, leaves and tufts by the
 * backwaters, 416 shrubs, stones and leaves round the hill fort, 28
 * shells and stones on the beach, 574 tufts, bushes and leaves round the
 * stepwell, 16 marigolds on the kolam, 375 stones and leaves on the
 * farm, 513 pads, lotuses, bushes and leaves round the courtyard), so a
 * set
 * gone missing drops below it.
 */
const STATES = [
  { id: "backwaters", looks: BACKWATERS_IDS, fewest: 180 },
  { id: "rajasthan", looks: RAJASTHAN_IDS, fewest: 330 },
  { id: "goa", looks: GOA_IDS, fewest: 22 },
  { id: "gujarat", looks: GUJARAT_IDS, fewest: 460 },
  { id: "tamil-nadu", looks: TAMIL_NADU_IDS, fewest: 13 },
  { id: "punjab", looks: PUNJAB_IDS, fewest: 300 },
  { id: "west-bengal", looks: WEST_BENGAL_IDS, fewest: 410 },
] as const;

for (const { id, looks, fewest } of STATES) {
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
