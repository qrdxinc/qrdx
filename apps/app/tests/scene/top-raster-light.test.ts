// The server's faced raster of an island (components/scene/generated/
// top-raster.ts) lights it as the stage lights it faced, from numbers it
// copies or assumes about stage.ts: the faced lift, the Neutral tone
// mapping, the sun climbing to 89.4° with the fill opposite it, and no
// environment light faced. If the stage changes any of them, the raster's
// night pictures stop matching the page's, so this fails first. And the
// live rocket at night comes out in the tones Chrome drew it in.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { LIGHT_IDS } from "@/components/scene/catalog";
import { SHORT_LINK } from "@/components/scene/generated/scan-bars";
import {
  buildFacedScene,
  faceAndColour,
  facedIslandLight,
  LIT_LIGHTS,
  RASTER_FACED_LIFT,
  rasterTopView,
} from "@/components/scene/generated/top-raster";
import { ISLAND_SETTINGS } from "@/components/scene/island-sky";
import { getSceneMatrix } from "@/components/scene/matrix";
import { SCORE_CODE_WIDTH } from "@/components/scene/scene-score-props";
import { SCENES } from "@/components/scene/scenes";
import type { IslandSetting } from "@/components/scene/scenes/types";

beforeAll(() => {
  globalThis.document ??= {
    createElement: () => ({ width: 0, height: 0, getContext: () => null }),
  } as unknown as Document;
});

const STAGE = readFileSync(
  join(__dirname, "../../components/scene/stage.ts"),
  "utf8",
);

describe("the faced raster's light, against the stage", () => {
  it("lifts pale colours as the stage's faced picture does", () => {
    expect(STAGE).toContain(`export const FACED_LIFT = ${RASTER_FACED_LIFT};`);
    expect(STAGE).toContain(
      "vec3 pale = smoothstep(vec3(0.3), vec3(0.75), colour.rgb);",
    );
  });

  it("tone maps with three.js's Neutral curve", () => {
    expect(STAGE).toContain("renderer.toneMapping = THREE.NeutralToneMapping;");
  });

  it("puts the sun overhead faced, the fill opposite, and no environment light on an island", () => {
    expect(STAGE).toContain("lerp(look.sun.elevation, 89.4, t)");
    expect(STAGE).toContain("lerp(look.sun.azimuth, 0, t)");
    expect(STAGE).toContain(
      "fill.position.set(-islandSun.x, 0.6, -islandSun.z)",
    );
    expect(STAGE).toMatch(
      /applyIslandTurn[\s\S]*scene\.environmentIntensity = 0;[\s\S]*renderer\.toneMappingExposure = lerp\(look\.exposure\[0\], look\.exposure\[1\], t\)/,
    );
  });

  it("takes each setting's faced values in every light", () => {
    for (const setting of Object.keys(ISLAND_SETTINGS) as IslandSetting[]) {
      for (const light of LIGHT_IDS) {
        const look = ISLAND_SETTINGS[setting].lights[light];
        const faced = facedIslandLight(setting, light);
        expect(faced.exposure).toBe(look.exposure[1]);
        expect(faced.direct).toHaveLength(2);
        for (const direct of faced.direct) {
          // Both overhead, within a degree and a half
          expect(direct.y).toBeGreaterThan(Math.cos((1.5 * Math.PI) / 180));
        }
        expect(Math.max(...faced.sky)).toBeGreaterThan(0);
      }
    }
  });

  it("lights only the night", () => {
    expect([...LIT_LIGHTS]).toEqual(["night"]);
  });

  it("draws the live rocket at night in the tones Chrome draws it (mean grey of the module centres)", () => {
    const { dark } = getSceneMatrix(SHORT_LINK);
    const { group, size } = buildFacedScene(SCENES.rocket, SHORT_LINK, {
      colour: "mars",
    });
    faceAndColour(group, "mars", "night");
    const raster = rasterTopView(group, size, { width: SCORE_CODE_WIDTH });
    const across = size + 2 * raster.quiet;
    const sums = { dark: [0, 0], pale: [0, 0] };
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const x = Math.floor(
          ((c + raster.quiet + 0.5) / across) * raster.width,
        );
        const y = Math.floor(
          ((r + raster.quiet + 0.5) / across) * raster.width,
        );
        const i = (y * raster.width + x) * 4;
        const grey =
          0.2126 * (raster.data[i] as number) +
          0.7152 * (raster.data[i + 1] as number) +
          0.0722 * (raster.data[i + 2] as number);
        const sum = dark[r]?.[c] ? sums.dark : sums.pale;
        sum[0] += grey;
        sum[1] += 1;
      }
    }
    // Chrome's faced view, 26 Dec (all three palettes): dark 32, pale 223
    // (flat colours gave 34 and 249: the pale tops clipped to white)
    expect(Math.abs(sums.dark[0] / sums.dark[1] - 32)).toBeLessThan(4);
    expect(Math.abs(sums.pale[0] / sums.pale[1] - 223)).toBeLessThan(4);
  }, 120_000);
});
