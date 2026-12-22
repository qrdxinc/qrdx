import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import { SCENES } from "@/components/scene/scenes";
import type { Foliage } from "@/components/scene/scenes/organic-kit";
import { SEASON_IDS } from "@/components/scene/scenes/seasons";

// The scene paints its textures on canvases; in node a blank one will do,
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

describe("the four seasons' foliage", () => {
  for (const link of LINKS) {
    it(`keeps every card by its own dark module through the whole turn (${link.length} chars)`, () => {
      const { dark, size } = getSceneMatrix(link);
      const scene = SCENES.seasons;
      const rand = createRandom(seedFrom(`seasons:${link}`));
      const group = scene.build({
        blocks: partitionDark(dark, scene.limits, rand),
        choice: { colour: "spring", frame: "plain", light: "day" },
        dark,
        rand,
        size,
      });
      const at = new THREE.Vector3();
      for (const season of SEASON_IDS) {
        const sets: Foliage[] = group.userData.seasonFoliage(season);
        expect(sets.length, season).toBeGreaterThan(0);
        let cards = 0;
        let furthest = 0;
        for (const set of sets) {
          for (const [i, pose] of set.poses.entries()) {
            cards += 1;
            const [hx, hz] = pose.home;
            // Its module is a dark one
            const x = Math.floor(hx + size / 2);
            const y = Math.floor(hz + size / 2);
            expect(dark[y]?.[x], `${season} card ${i} home`).toBe(true);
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
        expect(cards, season).toBeGreaterThan(50);
        expect(furthest, `${season}: furthest sideways`).toBeLessThanOrEqual(
          REACH,
        );
      }
    });
  }

  it("counts its accents for each season", () => {
    const link = LINKS[0] as string;
    const { dark, size } = getSceneMatrix(link);
    const scene = SCENES.seasons;
    const rand = createRandom(seedFrom(`seasons:${link}`));
    const group = scene.build({
      blocks: partitionDark(dark, scene.limits, rand),
      choice: { colour: "spring", frame: "plain", light: "day" },
      dark,
      rand,
      size,
    });
    for (const season of SEASON_IDS) {
      group.userData.applyOptions({ colour: season });
      expect(group.userData.accentCount, season).toBeGreaterThanOrEqual(1);
    }
  });
});
