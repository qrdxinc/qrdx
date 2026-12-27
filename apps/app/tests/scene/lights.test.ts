// The scenes' lights (components/scene/lights.ts). Facing you, every light
// eases to a top light that keeps its mood's tint. That top light has to be
// as bright as Day's: until 16 Dec 2026 Night's was a deeper blue at about
// Day's intensity, which is a quarter less light, so every scene's pale floor
// came out near 200 of 255. Beside white paper a scanner then takes the two
// modules of quiet zone for dark at small sizes, and a long link scored 65
// where its plain code scores 75 (tests/scene/scene-score.test.ts shows the
// same with hand-drawn pixels). Golden hour's warm tint cost 7 % the same
// way, enough to tip the cake.
import { describe, expect, it } from "vitest";
import { LIGHT_IDS } from "@/components/scene/catalog";
import {
  facedLuminance,
  LIGHT_PRESETS,
  luminance,
} from "@/components/scene/lights";

describe("the scenes' lights, facing you", () => {
  it("measures luminance as Rec. 709 does", () => {
    expect(luminance(0xff_ff_ff)).toBeCloseTo(1, 5);
    expect(luminance(0x00_00_00)).toBe(0);
    expect(luminance(0x00_ff_00)).toBeCloseTo(0.7152, 4);
    // A tint takes light away: the old Night sun, a moonlit blue
    expect(luminance(0xdd_e6_ff)).toBeLessThan(0.8);
  });

  it("gives every light a top light as bright as Day's", () => {
    const day = facedLuminance("day");
    for (const light of LIGHT_IDS) {
      const faced = facedLuminance(light);
      // Within 2 % under, and not so far over that the dark modules lift
      expect(faced.sun / day.sun, `${light} sun`).toBeGreaterThan(0.98);
      expect(faced.sun / day.sun, `${light} sun`).toBeLessThan(1.06);
      expect(faced.sky / day.sky, `${light} sky`).toBeGreaterThan(0.98);
      expect(faced.sky / day.sky, `${light} sky`).toBeLessThan(1.06);
      expect(faced.environment, `${light} environment`).toBe(day.environment);
    }
  });

  it("keeps each mood's tint in its top light (Night isn't Day facing you)", () => {
    const channels = (hex: number) => [
      (hex >> 16) & 0xff,
      (hex >> 8) & 0xff,
      hex & 0xff,
    ];
    const [nightRed, , nightBlue] = channels(
      LIGHT_PRESETS.night.faced.sunColor,
    );
    expect(nightBlue - nightRed).toBeGreaterThanOrEqual(20);
    const [goldenRed, , goldenBlue] = channels(
      LIGHT_PRESETS.golden.faced.sunColor,
    );
    expect(goldenRed - goldenBlue).toBeGreaterThanOrEqual(16);
    expect(LIGHT_PRESETS.day.faced.sunColor).toBe(0xff_ff_ff);
  });

  it("leaves the angled moods alone: Night at an angle stays dim", () => {
    const { night, day } = LIGHT_PRESETS;
    expect(night.sun.intensity).toBeLessThan(day.sun.intensity * 0.5);
    expect(night.environment).toBeLessThan(day.environment * 0.5);
  });
});
