import { beforeAll, describe, expect, it } from "vitest";
import { HERO_IDS } from "@/components/scene/catalog";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import { SCENES } from "@/components/scene/scenes";
import { centreArea, inCentre } from "@/components/scene/scenes/centre-piece";
import {
  ISLAND_QUIET,
  type IslandData,
} from "@/components/scene/scenes/island-kit";

// A scene's one landmark in the middle stands on a square cleared as the
// engine clears the space under a logo (centre-piece.ts; the square's size
// and budget are checked in island.test.ts). Here: only the scenes that ask
// for one clear it, and they clear the square centreArea gives.

const LINKS = [
  "https://qrdx.dev",
  "https://qrdx.dev/scan?ref=holiday-card&utm_source=social&utm_medium=share&utm_campaign=winter-026&lang=fr",
];

beforeAll(() => {
  // Some kits paint on canvases; in node a blank canvas will do
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

describe("the cleared middle", () => {
  it("is a centred square, and nothing outside it is in it", () => {
    for (const link of LINKS) {
      const { size } = getSceneMatrix(link);
      const area = centreArea(size, ISLAND_QUIET);
      expect(area).not.toBeNull();
      if (!area) continue;
      expect(inCentre(area, area.r, area.c)).toBe(true);
      expect(
        inCentre(area, area.r + area.size - 1, area.c + area.size - 1),
      ).toBe(true);
      expect(inCentre(area, area.r - 1, area.c)).toBe(false);
      expect(inCentre(area, area.r, area.c + area.size)).toBe(false);
      expect(inCentre(null, area.r, area.c)).toBe(false);
    }
    expect(centreArea(30, ISLAND_QUIET)).toBeNull();
  });

  it("is cleared only in the scenes that ask for it", () => {
    const withCentre: string[] = [];
    for (const id of HERO_IDS) {
      const scene = SCENES[id];
      if (!scene.island) continue;
      const link = LINKS[1] as string;
      const { dark, size } = getSceneMatrix(link);
      const rand = createRandom(seedFrom(`${id}:${link}`));
      const group = scene.build({
        blocks: partitionDark(dark, scene.limits, rand),
        dark,
        motion: false,
        rand,
        size,
      });
      const data = group.userData.island as IslandData;
      if (data.centre) {
        withCentre.push(id);
        expect(data.centre).toEqual(centreArea(size, ISLAND_QUIET));
      }
    }
    expect(withCentre).toContain("bengaluru");
    expect(withCentre).toContain("rocket");
    expect(withCentre).not.toContain("castle");
    expect(withCentre).not.toContain("pizza");
    expect(withCentre).not.toContain("diwali");
  });
});
