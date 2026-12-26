import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import {
  BACKDROP_IDS,
  HERO_CHOICES,
  HERO_IDS,
  LIGHT_IDS,
} from "@/components/scene/catalog";
import { ISLAND_SETTINGS, ISLAND_VIEW } from "@/components/scene/island-sky";
import { getSceneMatrix } from "@/components/scene/matrix";
import { partitionDark } from "@/components/scene/partition";
import { createRandom, seedFrom } from "@/components/scene/random";
import { SCENES } from "@/components/scene/scenes";
import {
  centreArea,
  centreDamage,
} from "@/components/scene/scenes/centre-piece";
import {
  ISLAND_QUIET,
  type IslandData,
  MARGIN,
  SWAY,
} from "@/components/scene/scenes/island-kit";
import {
  centreChecks,
  codeTops,
  eyeChecks,
  LINKS,
  motionChecks,
  stillState,
  TIMES,
  topCaster,
  trianglesOf,
} from "./island-checks";

// The island rule (scenes with `island`, built with island-kit.ts):
// 1. The turn is the camera's: the scene has no `onTurn`, so nothing in it
//    can change as the view rises (the stage moves the camera, the sun and
//    the sky light, and fades its post effects).
// 2. From straight above the island's top is the code: every dark module's
//    topmost surface at most `TOP_DARK` light, every light module's and
//    every quiet-zone module's at least `TOP_PALE`, the same at every moment
//    of the motion; everything placed stays `MARGIN` inside its own module
//    or rectangle; leaves sway less than that.
// 3. Nothing that moves (birds, balloons, rocks, lanterns) is ever over the
//    code or its quiet zone; sails turn inside their own rectangle.
// 4. The eyes are landmarks: well above everything near them (a food scene
//    piles them only a little higher, `eyeRise`), their pale moat and
//    courtyard bare, their spires in sight from the angled view.
// 5. A scene with one centre piece (the lighthouse, the windmill) clears a
//    square in the middle of its code the way a logo's space is cleared
//    (centre-piece.ts: level H, within the logo budget). Straight down,
//    rule 2 holds everywhere but that square, and the piece's plan stays
//    inside it; nothing moving is over the code but its sails, in their
//    own rectangle. The piece is then the landmark, well above everything
//    on the code and its quiet zone, its top in sight from the angled
//    view; its eyes are low, their moat and courtyard bare.

beforeAll(() => {
  // Some kits paint on canvases; in node a blank canvas will do
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});


const ISLAND_IDS = HERO_IDS.filter((id) => SCENES[id].island);


function build(id: (typeof ISLAND_IDS)[number], link: string, motion: boolean) {
  const scene = SCENES[id];
  const { dark, size } = getSceneMatrix(link);
  const rand = createRandom(seedFrom(`${id}:${link}`));
  const group = scene.build({
    blocks: partitionDark(dark, scene.limits, rand),
    choice: {
      colour: HERO_CHOICES[id].colours[0],
      frame: HERO_CHOICES[id].frames[0],
      light: HERO_CHOICES[id].defaults.light,
    },
    dark,
    motion,
    rand,
    size,
  });
  return { dark, group, size, data: group.userData.island as IslandData };
}

describe("islands: the kit's margins", () => {
  it("keeps parts a margin inside their module and leaves swaying less", () => {
    expect(MARGIN).toBeGreaterThanOrEqual(0.04);
    expect(SWAY.x).toBeLessThan(0.05);
    expect(SWAY.z).toBeLessThan(0.05);
    expect(SWAY.x).toBeLessThan(MARGIN);
    expect(SWAY.z).toBeLessThan(MARGIN);
    expect(ISLAND_QUIET).toBe(4);
  });

  it("has the islands", () => {
    expect(ISLAND_IDS).toEqual(
      expect.arrayContaining(["castle", "pizza", "diwali", "cake", "chai"]),
    );
  });
});

describe("islands: the centre piece's square", () => {
  it("is centred, odd and within the logo budget at level H", () => {
    // The budget a logo gets (qrdx/core logo-budget.ts): 60% of each block's repair
    const budgets: Record<number, number> = { 29: 6, 57: 8 };
    for (const link of LINKS) {
      const { size } = getSceneMatrix(link);
      const area = centreArea(size, ISLAND_QUIET);
      expect(area, link).not.toBeNull();
      if (!area) continue;
      expect(area.size % 2).toBe(1);
      expect(area.r).toBe((size - area.size) / 2);
      expect(area.c).toBe(area.r);
      expect(Math.max(...centreDamage(size, area.size))).toBeLessThanOrEqual(
        budgets[size] as number,
      );
    }
    expect(centreArea(29, ISLAND_QUIET)?.size).toBe(7);
    expect(centreArea(57, ISLAND_QUIET)?.size).toBe(13);
  });
});

describe("islands: the turn is the camera's, and from above the island is the code", () => {
  for (const id of ISLAND_IDS) {
    const scene = SCENES[id];

    it(`${id}: is drawn as an island, with nothing for the turn to change`, () => {
      expect(scene.hero).toBeUndefined();
      expect(scene.island?.turnSeconds).toBeGreaterThan(1);
      const { group } = build(id, LINKS[0] as string, true);
      expect(group.userData.onTurn).toBeUndefined();
      expect(group.userData.applyOptions).toBeTypeOf("function");
      expect(group.userData.onFrame).toBeTypeOf("function");
      // Reduced motion: nothing to move it
      const still = build(id, LINKS[0] as string, false);
      expect(still.group.userData.onFrame).toBeUndefined();
    });

    for (const link of LINKS) {
      it(`${id}: every colour and light, straight down, at several moments (${link.length} chars)`, () => {
        const { dark, group, size, data } = build(id, link, true);
        const problems: string[] = [];
        const say = (text: string) => {
          if (problems.length < 16) problems.push(text);
        };
        // Everything placed stays inside its own module or rectangle
        for (const { plan, rect, what } of data.footprints) {
          if (
            plan[0] < rect[0] + MARGIN - 1e-6 ||
            plan[1] < rect[1] + MARGIN - 1e-6 ||
            plan[2] > rect[2] - MARGIN + 1e-6 ||
            plan[3] > rect[3] - MARGIN + 1e-6
          ) {
            say(
              `a ${what} past its rectangle: (${plan.map((v) => v.toFixed(3)).join(", ")}) in (${rect.map((v) => v.toFixed(2)).join(", ")})`,
            );
          }
        }
        const reach = data.half * 2.4;
        const { colours } = HERO_CHOICES[id];
        // The motion: still parts stay put, moving ones stay off the code,
        // and straight down reads the same at every moment
        const first = stillState(group);
        let seen0: string | null = null;
        for (const time of TIMES) {
          motionChecks(group, data, time, say);
          if (stillState(group) !== first)
            say(`at ${time}s a still part moved`);
          const seen = codeTops(
            topCaster(trianglesOf(group), reach),
            dark,
            `${time}s`,
            say,
            data.centre,
          ).join();
          seen0 ??= seen;
          if (seen !== seen0) say(`at ${time}s straight down differs`);
        }
        // Every colour under every light
        for (const colour of colours) {
          for (const light of LIGHT_IDS) {
            group.userData.applyOptions({ colour, light });
            group.userData.onFrame?.(TIMES[2]);
            codeTops(
              topCaster(trianglesOf(group), reach),
              dark,
              `${colour} ${light}`,
              say,
              data.centre,
            );
          }
        }
        // The eyes
        const tris = trianglesOf(group);
        eyeChecks(topCaster(tris, reach), tris, data, size, say);
        centreChecks(topCaster(tris, reach), tris, data, size, say);
        expect(problems).toEqual([]);
        // Long builds and many rays: slow on a loaded machine
      }, 240_000);
    }
  }
});

// Settings (island-sky.ts, `ISLAND_SETTINGS`; island-settings.ts): an
// island off the sky stands on a counter or in a town. The setting is the
// scene's own ground, so the same rule holds: straight down the code's
// square is the code at every colour, light and backdrop, with motion on
// (the oven's fire, the steam, the lanterns), at the angle and faced. The
// turn is the camera's (no `onTurn`), so the geometry the rays meet at
// t = 0 and t = 1 is the same; the faced light equals the sky island's.
const SETTING_IDS = ISLAND_IDS.filter(
  (id) => (SCENES[id].island?.setting ?? "sky") !== "sky",
);

describe("islands: settings", () => {
  it("has the settings, and pizza and Diwali stand in them", () => {
    expect(Object.keys(ISLAND_SETTINGS).sort()).toEqual([
      "city",
      "coast",
      "counter",
      "land",
      "sea",
      "sky",
      "town",
      "valley",
    ]);
    expect(SCENES.castle.island?.setting ?? "sky").toBe("sky");
    expect(SCENES.pizza.island?.setting).toBe("counter");
    expect(SCENES.diwali.island?.setting).toBe("town");
    expect(SCENES.cake.island?.setting).toBe("counter");
    expect(SCENES.chai.island?.setting).toBe("counter");
    expect(SCENES.flowers.island?.setting).toBe("land");
    expect(SCENES.village.island?.setting).toBe("valley");
    expect(SCENES.lighthouse.island?.setting).toBe("sea");
    expect(SCENES.bengaluru.island?.setting).toBe("city");
    expect(SCENES.rocket.island?.setting).toBe("coast");
  });

  it("lights every setting faced as the sky island is lit faced", () => {
    const sky = ISLAND_SETTINGS.sky.lights;
    for (const [name, setting] of Object.entries(ISLAND_SETTINGS)) {
      for (const light of LIGHT_IDS) {
        const a = setting.lights[light];
        const b = sky[light];
        const at = `${name} ${light}`;
        expect(a.sun.colour[1], at).toBe(b.sun.colour[1]);
        expect(a.sun.intensity[1], at).toBe(b.sun.intensity[1]);
        expect(a.exposure[1], at).toBe(b.exposure[1]);
        expect(a.hemisphere.intensity[1], at).toBe(b.hemisphere.intensity[1]);
        expect(a.hemisphere.faced ?? a.hemisphere, at).toMatchObject({
          ground: b.hemisphere.faced?.ground ?? b.hemisphere.ground,
          sky: b.hemisphere.faced?.sky ?? b.hemisphere.sky,
        });
        expect(a.fill, at).toEqual(b.fill);
      }
      // Faced, every setting frames the code the same; only the angle comes closer
      expect(setting.view.closer).toBeGreaterThanOrEqual(1);
      expect(setting.view.wide).toBeGreaterThanOrEqual(1);
      // A setting may look down more steeply, never less (the eye rays are
      // checked at ISLAND_VIEW's angled pitch, the shallowest)
      const pitch = setting.view.pitch ?? ISLAND_VIEW.pitch[0];
      expect(pitch, name).toBeGreaterThanOrEqual(ISLAND_VIEW.pitch[0]);
      expect(pitch, name).toBeLessThan(ISLAND_VIEW.pitch[1]);
    }
  });

  for (const id of SETTING_IDS) {
    for (const link of LINKS) {
      it(`${id}: straight down at t = 0 and t = 1, motion on, every colour, light and backdrop (${link.length} chars)`, () => {
        const { dark, group, data } = build(id, link, true);
        // The turn moves only the camera: nothing in the scene for t to change
        expect(group.userData.onTurn).toBeUndefined();
        expect(group.userData.onFrame).toBeTypeOf("function");
        const problems: string[] = [];
        const say = (text: string) => {
          if (problems.length < 16) problems.push(text);
        };
        const reach = data.half * 2.4;
        const { colours } = HERO_CHOICES[id];
        const seen = new Map<string, string>();
        for (const turn of [0, 1]) {
          for (const colour of colours) {
            for (const light of LIGHT_IDS) {
              for (const backdrop of BACKDROP_IDS) {
                group.userData.applyOptions({ backdrop, colour, light });
                group.userData.onFrame?.(TIMES[turn === 0 ? 1 : 2]);
                const key = `${colour} ${light} ${backdrop}`;
                const tops = codeTops(
                  topCaster(trianglesOf(group), reach),
                  dark,
                  `t ${turn}, ${key}`,
                  say,
                  data.centre,
                ).join();
                const before = seen.get(key);
                if (before !== undefined && before !== tops) {
                  say(`${key}: straight down differs at t 0 and t 1`);
                }
                seen.set(key, tops);
              }
            }
          }
        }
        expect(problems).toEqual([]);
      }, 600_000);
    }
  }
});

describe("islands: the check itself", () => {
  it("catches a light top on dark, a dark top on light, a part past its rectangle and a bird over the code", () => {
    const id = ISLAND_IDS[0];
    if (!id) return;
    const { dark, group, size, data } = build(id, LINKS[0] as string, true);
    const half = size / 2;
    let darkAt = { x: 8, y: 8 };
    let lightAt = { x: 8, y: 8 };
    for (let y = 9; y < size - 9; y++) {
      for (let x = 9; x < size - 9; x++) {
        if (dark[y]?.[x]) darkAt = { x, y };
        else lightAt = { x, y };
      }
    }
    const box = (at: { x: number; y: number }, color: number, y = 12) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.3, 0.3),
        new THREE.MeshStandardMaterial({ color }),
      );
      mesh.position.set(at.x - half + 0.5, y, at.y - half + 0.5);
      group.add(mesh);
      return mesh;
    };
    box(darkAt, 0xff_ff_ff);
    box(lightAt, 0x22_22_22);
    const problems: string[] = [];
    const say = (text: string) => problems.push(text);
    codeTops(
      topCaster(trianglesOf(group), data.half * 2.4),
      dark,
      "check",
      say,
    );
    expect(
      problems.some((p) =>
        p.includes(`on dark check (${darkAt.x},${darkAt.y})`),
      ),
    ).toBe(true);
    expect(
      problems.some((p) =>
        p.includes(`on light check (${lightAt.x},${lightAt.y})`),
      ),
    ).toBe(true);
    // A bird that strays over the code
    const bird = box({ x: 3, y: 3 }, 0x33_33_33, 20);
    data.movers.push({ object: bird, update: () => undefined });
    problems.length = 0;
    motionChecks(group, data, 0, say);
    expect(problems.some((p) => p.includes("over the code"))).toBe(true);
    data.movers.pop();
  });
});
