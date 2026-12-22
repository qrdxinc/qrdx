import type { LightId } from "./catalog";

/**
 * The three lights, shared by every scene (colours as hex numbers). At an
 * angle each sets the mood; as the scene faces you it eases to `faced`, a
 * top light bright enough to read the code that keeps the mood's tint.
 *
 * Every `faced` light is as bright as Day's: its sun and its sky each carry
 * Day's luminance (colour × intensity, see `facedLuminance`), and the
 * environment is Day's. A tint takes light away (a moonlit blue at the same
 * intensity is a quarter dimmer), and a pale floor that comes out much under
 * paper white reads as dark beside white paper at small sizes: a scanner
 * then loses the quiet zone. `tests/scene/lights.test.ts` holds this.
 */
export interface LightPreset {
  bloom: { radius: number; strength: number; threshold: number };
  environment: number;
  exposure: number;
  /** How soft the sun's shadows are (the shadow map's blur radius) */
  shadowSoftness: number;
  faced: {
    environment: number;
    sky: number;
    skyColor: number;
    sun: number;
    sunColor: number;
  };
  sky: { color: number; ground: number; intensity: number };
  sun: { azimuth: number; color: number; elevation: number; intensity: number };
}

export const LIGHT_PRESETS: Record<LightId, LightPreset> = {
  // A warm winter day: a cream sky, a soft sun, plenty of bounce light
  day: {
    sun: { azimuth: -50, color: 0xff_e8_cc, elevation: 40, intensity: 1.95 },
    sky: { color: 0xd6_e0_f2, ground: 0xff_ee_da, intensity: 0.78 },
    environment: 0.5,
    exposure: 1,
    shadowSoftness: 7,
    bloom: { strength: 0.35, radius: 0.2, threshold: 2.2 },
    faced: {
      sun: 1.02,
      sunColor: 0xff_ff_ff,
      sky: 0.36,
      skyColor: 0xff_ff_ff,
      environment: 0.3,
    },
  },
  golden: {
    sun: { azimuth: -58, color: 0xff_cf_9a, elevation: 19, intensity: 2.2 },
    sky: { color: 0xbe_cf_ec, ground: 0xff_e6_cc, intensity: 0.42 },
    environment: 0.28,
    exposure: 1,
    shadowSoftness: 4,
    bloom: { strength: 0.75, radius: 0.2, threshold: 2 },
    // Day's brightness with a warm tint (the tint alone dimmed it by 7 %)
    faced: {
      sun: 1.1,
      sunColor: 0xff_f6_ea,
      sky: 0.38,
      skyColor: 0xff_fa_f2,
      environment: 0.3,
    },
  },
  night: {
    sun: { azimuth: 40, color: 0xb0_c4_ff, elevation: 40, intensity: 0.72 },
    sky: { color: 0x46_5a_8c, ground: 0x22_28_38, intensity: 0.48 },
    environment: 0.12,
    exposure: 1,
    shadowSoftness: 4,
    bloom: { strength: 1, radius: 0.32, threshold: 1.5 },
    // Moonlight from straight above: cool, and as bright as Day's top
    // light (at 0.98 and 0.4 with a deeper blue it was a quarter dimmer,
    // and every scene's pale floor came out near 200 of 255)
    faced: {
      sun: 1.22,
      sunColor: 0xe6_ec_ff,
      sky: 0.49,
      skyColor: 0xd6_e0_ff,
      environment: 0.3,
    },
  },
};

const linear = (channel: number) => {
  const c = channel / 255;
  return c <= 0.040_45 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** A colour's luminance (Rec. 709, linear), 1 for white. */
export const luminance = (hex: number) =>
  0.2126 * linear((hex >> 16) & 0xff) +
  0.7152 * linear((hex >> 8) & 0xff) +
  0.0722 * linear(hex & 0xff);

/**
 * How bright a light's `faced` top light is on a surface facing up: its
 * sun's and its sky's luminance, and its environment.
 */
export function facedLuminance(light: LightId) {
  const { faced } = LIGHT_PRESETS[light];
  return {
    environment: faced.environment,
    sky: faced.sky * luminance(faced.skyColor),
    sun: faced.sun * luminance(faced.sunColor),
  };
}
