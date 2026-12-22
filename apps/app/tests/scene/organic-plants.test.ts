import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { HERO_CHOICES } from "@/components/scene/catalog";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import { SCENES } from "@/components/scene/scenes";
import type { Foliage } from "@/components/scene/scenes/organic-kit";

// The scenes paint their textures on canvases; in node a blank one will do,
// since this test only reads where the cards are.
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

/** The furthest a card may stand sideways from its own module, in modules. */
const REACH = 1.5;

/**
 * The plant scenes in the leafy look (organic-plants-kit.ts), and how many
 * cards each colour must at least have. The cactus is mostly solid ribbed
 * bodies that fold away; only its pads, flowers and rosettes are cards
 * (43 to 46 on the short link, about 100 on the long one).
 */
const PLANTS = {
  bonsai: 50,
  banyan: 50,
  flowers: 50,
  cactus: 30,
  "sikkim-tea": 50,
  himachal: 50,
  kashmir: 50,
  onam: 50,
  monsoon: 50,
} as const;

describe("the plant scenes' foliage", () => {
  for (const [id, least] of Object.entries(PLANTS)) {
    const scene = SCENES[id as keyof typeof PLANTS];
    const colours = HERO_CHOICES[id as keyof typeof PLANTS].colours;
    for (const link of LINKS) {
      it(`${id}: every card stays by its own dark module through the whole turn, in every colour (${link.length} chars)`, () => {
        const { dark, size } = getSceneMatrix(link);
        const rand = createRandom(seedFrom(`${id}:${link}`));
        const group = scene.build({
          blocks: partitionDark(dark, scene.limits, rand),
          choice: { colour: colours[0], frame: "plain", light: "day" },
          dark,
          rand,
          size,
        });
        const at = new THREE.Vector3();
        for (const colour of colours) {
          const sets: Foliage[] = group.userData.lookFoliage(colour);
          expect(sets.length, colour).toBeGreaterThan(0);
          let cards = 0;
          let furthest = 0;
          for (const set of sets) {
            for (const [i, pose] of set.poses.entries()) {
              cards += 1;
              const [hx, hz] = pose.home;
              // Its module is a dark one
              const x = Math.floor(hx + size / 2);
              const y = Math.floor(hz + size / 2);
              expect(dark[y]?.[x], `${colour} card ${i} home`).toBe(true);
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
          expect(cards, colour).toBeGreaterThan(least);
          expect(furthest, `${colour}: furthest sideways`).toBeLessThanOrEqual(
            REACH,
          );
          group.userData.applyOptions({ colour });
          expect(group.userData.accentCount, colour).toBeGreaterThanOrEqual(1);
        }
      });
    }
  }
});
