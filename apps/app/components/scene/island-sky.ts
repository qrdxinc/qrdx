import type { BackdropId, LightId } from "./catalog";
import type { IslandSetting } from "./scenes/types";

/**
 * The sky round a sky island (stage.ts, island mode): its light and its
 * colours, as data. Golden is the light the owner approved on the sky-island
 * prototype (a low warm sun, a peach horizon); Day is the same island at
 * mid-morning; Night is the prototype's night (lit windows, lanterns, stars).
 *
 * Every pair is an angled value and a faced one: as the camera rises to face
 * the code, the sun climbs overhead and whitens, the sky light grows and the
 * camera's exposure opens (as a phone's does when it looks at a code). None
 * of it changes which squares read dark or light (measured, see the island
 * lane's report); colours are sRGB hex numbers.
 */
export interface IslandLight {
  /** Bloom at an angle (none faced) */
  bloom: { radius: number; strength: number; threshold: number };
  /** The cloud sea under the island */
  cloud: { colour: number; emissive: number; emissiveIntensity: number };
  exposure: readonly [number, number];
  /** A cool light from the side away from the sun */
  fill: { colour: number; intensity: number };
  /** Haze far off, past the island */
  fog: number;
  hemisphere: {
    /** Its colours faced, where they differ from the angle's (a warm room at an angle) */
    faced?: { ground: number; sky: number };
    ground: number;
    intensity: readonly [number, number];
    sky: number;
  };
  /** 1 for stars in the sky */
  night: number;
  sky: IslandSkyColours;
  sun: {
    /** Degrees round from the camera's side at an angle (0 faced) */
    azimuth: number;
    colour: readonly [number, number];
    /** Degrees over the horizon at an angle (89.4 faced) */
    elevation: number;
    intensity: readonly [number, number];
  };
}

/** The sky sphere's gradient: overhead, half way, the horizon, below it, and the sun's glow. */
export interface IslandSkyColours {
  below: number;
  horizon: number;
  mid: number;
  sun: number;
  top: number;
}

export const ISLAND_LIGHTS: Record<LightId, IslandLight> = {
  // Mid-morning: a high clear sun, a blue sky paling to cream
  day: {
    sky: {
      top: 0x3a_7c_dc,
      mid: 0x92_c2_f2,
      horizon: 0xf6_ee_e2,
      below: 0xe2_ea_f6,
      sun: 0xff_f6_e0,
    },
    hemisphere: { sky: 0xb4_d0_ff, ground: 0xee_e0_d6, intensity: [1.3, 1.5] },
    sun: {
      azimuth: -18,
      colour: [0xff_ea_cc, 0xff_f8_f0],
      elevation: 40,
      intensity: [3.1, 2.8],
    },
    fill: { colour: 0xa8_c0_ff, intensity: 0.5 },
    exposure: [0.92, 1],
    bloom: { strength: 0.35, radius: 0.6, threshold: 2.2 },
    cloud: { colour: 0xff_ff_ff, emissive: 0xee_f2_fc, emissiveIntensity: 0.3 },
    fog: 0xe2_ea_f6,
    night: 0,
  },
  // The prototype's light: golden hour
  golden: {
    sky: {
      top: 0x3f_7f_d8,
      mid: 0x8f_bc_f0,
      horizon: 0xfd_e6_d0,
      below: 0xdf_e6_f6,
      sun: 0xff_f0_c8,
    },
    hemisphere: { sky: 0xac_cb_ff, ground: 0xe9_d6_cf, intensity: [1.15, 1.5] },
    sun: {
      azimuth: -18,
      colour: [0xff_c9_8f, 0xff_f6_ea],
      elevation: 24,
      intensity: [3.4, 2.8],
    },
    fill: { colour: 0xa8_c0_ff, intensity: 0.55 },
    exposure: [0.9, 1],
    bloom: { strength: 0.5, radius: 0.6, threshold: 2.2 },
    cloud: {
      colour: 0xff_ff_ff,
      emissive: 0xe9_ee_fc,
      emissiveIntensity: 0.28,
    },
    fog: 0xdd_e4_f4,
    night: 0,
  },
  // The prototype's night: moonlight, lit windows, stars
  night: {
    sky: {
      top: 0x0b_10_30,
      mid: 0x2a_2f_63,
      horizon: 0x6b_5b_8e,
      below: 0x3c_3d_6b,
      sun: 0x9f_b3_ff,
    },
    hemisphere: { sky: 0x5a_6b_b0, ground: 0x2a_24_40, intensity: [0.55, 0.8] },
    sun: {
      azimuth: -18,
      colour: [0xa9_b8_ff, 0xdf_e6_ff],
      elevation: 40,
      intensity: [0.9, 1.6],
    },
    fill: { colour: 0x6b_5c_cf, intensity: 0.35 },
    exposure: [1, 2.6],
    // A little more glow than the prototype's 0.9: it carries the warmth the
    // eyes' lamps gave (the lamps are gone, see island-kit.ts); none faced
    bloom: { strength: 1.1, radius: 0.6, threshold: 1.4 },
    cloud: { colour: 0x8d_8f_c0, emissive: 0x1a_1d_40, emissiveIntensity: 0.6 },
    fog: 0x6b_5b_8e,
    night: 1,
  },
};

/**
 * The backdrops as skies. A light's own backdrop (LIGHT_BACKDROPS) leaves
 * its sky as it is; any other tints it this far towards the backdrop's.
 */
export const ISLAND_BACKDROP_MIX = 0.6;

export const ISLAND_BACKDROP_SKIES: Record<
  BackdropId,
  IslandSkyColours & { stars: number }
> = {
  paper: {
    top: 0x6a_92_d0,
    mid: 0xb8_cc_e6,
    horizon: 0xfa_f2_e4,
    below: 0xec_e6_dc,
    sun: 0xff_f4_dc,
    stars: 0,
  },
  mist: {
    top: 0x5e_84_a8,
    mid: 0xa6_bc_cc,
    horizon: 0xe8_ee_f2,
    below: 0xd8_e0_e8,
    sun: 0xf4_f8_ff,
    stars: 0,
  },
  blush: {
    top: 0x6a_7c_c8,
    mid: 0xc8_b4_dc,
    horizon: 0xfc_dc_cc,
    below: 0xf0_dc_e0,
    sun: 0xff_e8_c8,
    stars: 0,
  },
  sage: {
    top: 0x4e_8c_9a,
    mid: 0xa4_c8_bc,
    horizon: 0xee_f2_e0,
    below: 0xdc_e6_d8,
    sun: 0xf8_ff_e4,
    stars: 0,
  },
  dusk: {
    top: 0x2a_2c_5e,
    mid: 0x6c_5e_9a,
    horizon: 0xe8_a8_a0,
    below: 0x8a_7c_a8,
    sun: 0xff_c8_a0,
    stars: 0.4,
  },
  night: {
    top: 0x08_0c_24,
    mid: 0x1c_26_52,
    horizon: 0x4a_4e_86,
    below: 0x2a_30_5a,
    sun: 0x9f_b3_ff,
    stars: 1,
  },
};

/** How a sky island's view moves from the angle (0) to facing the code (1). */
export const ISLAND_VIEW = {
  /** The camera's pitch over the horizon, degrees */
  pitch: [20, 90],
  /** Round from the code's free corner, degrees */
  yaw: [38, 0],
  /** The field of view, eased in log space, degrees */
  fov: [38, 0.6],
  /** The lens shift: the island sits this share of the frame lower at an angle */
  shift: 0.15,
  /** The share of the frame the island's top (code and quiet zone) spans */
  fit: [0.84, 0.62],
  /** The island's top plus a little of its rim, in spans of the top */
  span: [1.12, 1],
  /**
   * How much wider than tall the island looks (turned 38°, with its rim):
   * a frame narrower than this backs the camera off so the island's
   * corners stay in it (a square card, a phone held upright)
   */
  wide: [1.45, 1],
  /** Where the view aims, in spans of the top under it */
  targetY: -0.12,
  /** The focus blur's band round the island, as a share of the frame */
  focusBand: 0.2,
} as const;

/**
 * The counter's light: a pizzeria's kitchen round a board on its counter.
 * The angled values light the room; every faced value is the sky island's
 * own (the same sun, sky light and exposure over the code), so the code
 * reads as it does on the castle. Its "sky" is the room beyond the walls.
 */
export const COUNTER_LIGHTS: Record<LightId, IslandLight> = {
  // A bright morning kitchen, light from a window to the left
  day: {
    ...ISLAND_LIGHTS.day,
    sky: {
      top: 0xd8_c6_ae,
      mid: 0xe4_d4_be,
      horizon: 0xee_e0_ca,
      below: 0xe0_d0_b8,
      sun: 0xff_f4_e0,
    },
    hemisphere: {
      sky: 0xff_f0_dc,
      ground: 0xc8_a8_88,
      intensity: [1.25, 1.5],
      faced: { sky: 0xb4_d0_ff, ground: 0xee_e0_d6 },
    },
    sun: {
      azimuth: -48,
      colour: [0xff_f2_e0, 0xff_f8_f0],
      elevation: 34,
      intensity: [3, 2.8],
    },
    exposure: [0.95, 1],
    bloom: { strength: 0.3, radius: 0.6, threshold: 2.2 },
    fog: 0xe8_dc_c8,
  },
  // Late afternoon: a low warm sun through the window on the pizza, the
  // room's light cooler round it, the oven glowing
  golden: {
    ...ISLAND_LIGHTS.golden,
    sky: {
      top: 0xa8_74_4c,
      mid: 0xc0_8a_62,
      horizon: 0xdc_aa_80,
      below: 0xc4_94_6a,
      sun: 0xff_d8_a0,
    },
    hemisphere: {
      sky: 0xe8_e0_dc,
      ground: 0x6a_4e_40,
      intensity: [1, 1.5],
      faced: { sky: 0xac_cb_ff, ground: 0xe9_d6_cf },
    },
    sun: {
      azimuth: -24,
      colour: [0xff_c8_8c, 0xff_f6_ea],
      elevation: 22,
      intensity: [3.4, 2.8],
    },
    exposure: [0.9, 1],
    bloom: { strength: 0.5, radius: 0.6, threshold: 2 },
    fog: 0xc8_aa_94,
  },
  // A late-night kitchen: the room dark and moonlit, the oven glowing
  night: {
    ...ISLAND_LIGHTS.night,
    sky: {
      top: 0x10_0b_09,
      mid: 0x1c_13_0f,
      horizon: 0x2c_1d_15,
      below: 0x1c_13_0f,
      sun: 0x2a_1a_10,
    },
    hemisphere: {
      sky: 0x52_5e_8a,
      ground: 0x2a_1e_18,
      intensity: [0.6, 0.8],
      faced: { sky: 0x5a_6b_b0, ground: 0x2a_24_40 },
    },
    sun: {
      azimuth: -30,
      colour: [0xff_b8_78, 0xdf_e6_ff],
      elevation: 38,
      intensity: [1.5, 1.6],
    },
    exposure: [1, 2.6],
    bloom: { strength: 0.9, radius: 0.6, threshold: 1.5 },
    fog: 0x2a_1c_14,
    night: 0,
  },
};

/**
 * The town's light: a square on the ground in an old town that goes on in
 * every direction, fading into an evening haze at the horizon. Faced, it
 * is the sky island's light. Night's glow is calmer than the floating
 * island's, so the houses' shapes read through it on small canvases.
 */
export const TOWN_LIGHTS: Record<LightId, IslandLight> = {
  // A clear festival morning, the haze pale over the far roofs
  day: {
    ...ISLAND_LIGHTS.day,
    sky: { ...ISLAND_LIGHTS.day.sky, horizon: 0xf2_e8_d8, below: 0xe8_e0_d0 },
    fog: 0xe8_e0_d0,
  },
  // A low sun turning the town gold, the sky amber at the horizon
  golden: {
    ...ISLAND_LIGHTS.golden,
    sky: {
      top: 0x5a_78_c0,
      mid: 0xd8_b0_98,
      horizon: 0xff_c4_84,
      below: 0xf0_b0_7c,
      sun: 0xff_d0_8a,
    },
    hemisphere: {
      sky: 0xff_d4_a8,
      ground: 0xb8_7a_50,
      intensity: [1.1, 1.5],
      faced: { sky: 0xac_cb_ff, ground: 0xe9_d6_cf },
    },
    sun: {
      azimuth: -24,
      colour: [0xff_a8_58, 0xff_f6_ea],
      elevation: 13,
      intensity: [3.8, 2.8],
    },
    exposure: [0.88, 1],
    bloom: { strength: 0.45, radius: 0.6, threshold: 2 },
    fog: 0xf0_b8_86,
  },
  // Evening: the sky deep blue, the lamps' warmth on the walls
  night: {
    ...ISLAND_LIGHTS.night,
    sky: {
      top: 0x0a_0e_2a,
      mid: 0x22_26_58,
      horizon: 0x6e_52_74,
      below: 0x40_32_52,
      sun: 0x9f_b3_ff,
    },
    hemisphere: {
      sky: 0x6a_5c_9a,
      ground: 0x6a_44_30,
      intensity: [0.6, 0.8],
      faced: { sky: 0x5a_6b_b0, ground: 0x2a_24_40 },
    },
    bloom: { strength: 0.5, radius: 0.5, threshold: 1.9 },
    fog: 0x40_32_52,
  },
};

/**
 * The land's light: a square on the ground in open country, the fields
 * and hills fading blue into a morning haze. Faced, it is the sky
 * island's light.
 */
export const LAND_LIGHTS: Record<LightId, IslandLight> = {
  // A fresh garden morning, the far hills blue in the haze
  day: {
    ...ISLAND_LIGHTS.day,
    sky: {
      ...ISLAND_LIGHTS.day.sky,
      mid: 0x9c_c4_ee,
      horizon: 0xe4_ec_f2,
      below: 0xd4_e0_ec,
    },
    fog: 0xd2_e0_ee,
  },
  // A low sun across the fields, the haze warm
  golden: {
    ...ISLAND_LIGHTS.golden,
    sky: {
      top: 0x4e_7c_cc,
      mid: 0xc4_b8_b4,
      horizon: 0xff_d2_9c,
      below: 0xf0_c4_98,
      sun: 0xff_dc_a0,
    },
    hemisphere: {
      sky: 0xff_dc_b4,
      ground: 0xa8_8a_5a,
      intensity: [1.1, 1.5],
      faced: { sky: 0xac_cb_ff, ground: 0xe9_d6_cf },
    },
    sun: {
      azimuth: -22,
      colour: [0xff_b4_68, 0xff_f6_ea],
      elevation: 15,
      intensity: [3.7, 2.8],
    },
    exposure: [0.9, 1],
    bloom: { strength: 0.45, radius: 0.6, threshold: 2 },
    fog: 0xf0_c8_9e,
  },
  // A moonlit garden: blue fields, warm windows
  night: {
    ...ISLAND_LIGHTS.night,
    sky: {
      top: 0x0a_10_2e,
      mid: 0x22_2c_5e,
      horizon: 0x4e_52_80,
      below: 0x2e_34_58,
      sun: 0x9f_b3_ff,
    },
    hemisphere: {
      sky: 0x5e_6e_b4,
      ground: 0x34_3a_44,
      intensity: [0.6, 0.8],
      faced: { sky: 0x5a_6b_b0, ground: 0x2a_24_40 },
    },
    bloom: { strength: 0.6, radius: 0.5, threshold: 1.8 },
    fog: 0x2e_34_58,
  },
};

/** What the stage draws round an island in each setting. */
/**
 * The city's light: a park on the ground in the middle of a modern city
 * (Bengaluru): apartment blocks and glass towers round it, the haze of the
 * city towards the horizon. Faced, it is the sky island's light.
 */
export const CITY_LIGHTS: Record<LightId, IslandLight> = {
  // A clear morning, the far towers pale in a white haze
  day: {
    ...ISLAND_LIGHTS.day,
    sky: {
      top: 0x3e_7e_d4,
      mid: 0x96_c0_ec,
      horizon: 0xee_f0_ee,
      below: 0xe2_e6_e8,
      sun: 0xff_f6_e0,
    },
    hemisphere: {
      sky: 0xb8_d2_ff,
      ground: 0xd6_d0_c2,
      intensity: [1.3, 1.5],
      faced: { sky: 0xb4_d0_ff, ground: 0xee_e0_d6 },
    },
    sun: {
      azimuth: -22,
      colour: [0xff_ee_d6, 0xff_f8_f0],
      elevation: 34,
      intensity: [3.2, 2.8],
    },
    fog: 0xe0_e6_ea,
  },
  // A low sun over the city, the haze amber, the towers' glass catching it
  golden: {
    ...ISLAND_LIGHTS.golden,
    sky: {
      top: 0x4e_74_c4,
      mid: 0xcc_b0_a8,
      horizon: 0xff_cc_96,
      below: 0xf0_bc_8c,
      sun: 0xff_d4_96,
    },
    hemisphere: {
      sky: 0xff_d8_b8,
      ground: 0xa8_7c_5c,
      intensity: [1.1, 1.5],
      faced: { sky: 0xac_cb_ff, ground: 0xe9_d6_cf },
    },
    sun: {
      azimuth: -26,
      colour: [0xff_b8_70, 0xff_f6_ea],
      elevation: 17,
      intensity: [3.7, 2.8],
    },
    exposure: [0.9, 1],
    bloom: { strength: 0.45, radius: 0.6, threshold: 2 },
    fog: 0xf2_c6_9e,
  },
  // Night: a deep blue sky, the city's glow low at the horizon
  night: {
    ...ISLAND_LIGHTS.night,
    sky: {
      top: 0x07_0c_26,
      mid: 0x1e_24_54,
      horizon: 0x7a_5c_7e,
      below: 0x46_38_5a,
      sun: 0x9f_b3_ff,
    },
    hemisphere: {
      sky: 0x66_6a_a4,
      ground: 0x5a_42_3c,
      intensity: [0.6, 0.8],
      faced: { sky: 0x5a_6b_b0, ground: 0x2a_24_40 },
    },
    bloom: { strength: 0.6, radius: 0.5, threshold: 1.8 },
    fog: 0x3e_32_54,
  },
};

/**
 * The coast's light: a launch site on the ground by the sea, the sky open
 * over the water, a sea haze at the horizon. Faced, it is the sky island's
 * light (the city's faced values, which are the sky island's).
 */
export const COAST_LIGHTS: Record<LightId, IslandLight> = {
  // A clear morning over the sea, the horizon pale with sea haze
  day: {
    ...CITY_LIGHTS.day,
    sky: {
      top: 0x2e_70_d0,
      mid: 0x86_ba_ec,
      horizon: 0xe4_ee_f2,
      below: 0xd2_e2_ea,
      sun: 0xff_f6_e0,
    },
    fog: 0xd8_e6_ee,
  },
  // A low sun over the water, the sky amber at the horizon
  golden: {
    ...CITY_LIGHTS.golden,
    sky: {
      top: 0x46_6c_c0,
      mid: 0xc4_ac_b0,
      horizon: 0xff_c8_90,
      below: 0xf0_b8_8a,
      sun: 0xff_d4_96,
    },
    fog: 0xf0_c4_9c,
  },
  // Night: a deep blue sky full of stars, no glow at the horizon but the sea's
  night: {
    ...CITY_LIGHTS.night,
    sky: {
      top: 0x05_09_20,
      mid: 0x14_1e_4a,
      horizon: 0x3a_46_78,
      below: 0x22_2a_50,
      sun: 0x9f_b3_ff,
    },
    fog: 0x26_2e_54,
  },
};

export interface IslandSettingLook {
  /** How far a backdrop that isn't the light's own tints the sky (the counter's walls take it instead) */
  backdropMix: number;
  /** The sea of clouds under the island */
  clouds: boolean;
  /** The haze: where it starts and where it is whole, in spans of the island's top past the island */
  fog: readonly [number, number];
  lights: Record<LightId, IslandLight>;
  /** How far round the island the sun's shadows reach, in spans of its top */
  shadow: number;
  /**
   * The angled view: `closer` brings the camera nearer than the sky
   * island's (a town's square fills the frame, the town round it is the
   * backdrop); `wide` replaces `ISLAND_VIEW.wide`'s angled value (how much
   * wider than tall the top looks, for narrow frames). Faced, every
   * setting frames the code the same. `pitch`, when given, replaces
   * `ISLAND_VIEW.pitch`'s angled value (a square on the ground looks down
   * more steeply, so it fills the frame); never below it.
   */
  view: { closer: number; pitch?: number; wide: number };
}

export const ISLAND_SETTINGS: Record<IslandSetting, IslandSettingLook> = {
  sky: {
    backdropMix: ISLAND_BACKDROP_MIX,
    clouds: true,
    fog: [0.6, 7],
    lights: ISLAND_LIGHTS,
    shadow: 1.6,
    view: { closer: 1, wide: ISLAND_VIEW.wide[0] },
  },
  counter: {
    backdropMix: 0,
    clouds: false,
    fog: [0.8, 9],
    lights: COUNTER_LIGHTS,
    shadow: 2.4,
    view: { closer: 1, wide: ISLAND_VIEW.wide[0] },
  },
  town: {
    backdropMix: ISLAND_BACKDROP_MIX * 0.7,
    clouds: false,
    fog: [0.4, 4.5],
    lights: TOWN_LIGHTS,
    shadow: 1.8,
    view: { closer: 1.5, wide: 1.1 },
  },
  land: {
    backdropMix: ISLAND_BACKDROP_MIX * 0.7,
    clouds: false,
    fog: [0.4, 5],
    lights: LAND_LIGHTS,
    shadow: 2,
    // On the ground the camera looks down more steeply, so the garden fills the frame
    view: { closer: 1.5, pitch: 36, wide: 1 },
  },
  // In a valley: the land's light, the camera lower and further out than
  // the land's, so the valley, its river and the mountains behind show
  valley: {
    backdropMix: ISLAND_BACKDROP_MIX * 0.7,
    clouds: false,
    fog: [0.5, 6],
    lights: LAND_LIGHTS,
    shadow: 2,
    view: { closer: 1.12, pitch: 24, wide: 1.05 },
  },
  // At sea level on a headland: the land's light and haze, the camera
  // lower and further out, so the sea and the coast show round the rock
  sea: {
    backdropMix: ISLAND_BACKDROP_MIX * 0.7,
    clouds: false,
    fog: [0.6, 6],
    lights: LAND_LIGHTS,
    shadow: 2,
    view: { closer: 1.08, pitch: 28, wide: 1.1 },
  },
  city: {
    backdropMix: ISLAND_BACKDROP_MIX * 0.7,
    clouds: false,
    fog: [0.4, 3.2],
    lights: CITY_LIGHTS,
    shadow: 1.8,
    view: { closer: 1.45, wide: 1.1 },
  },
  coast: {
    backdropMix: ISLAND_BACKDROP_MIX * 0.7,
    clouds: false,
    fog: [0.8, 5],
    lights: COAST_LIGHTS,
    shadow: 1.8,
    view: { closer: 1.35, wide: 1.1 },
  },
};
