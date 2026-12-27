// The 3D scenes' options as data (pure: no DOM, no three.js), so the page,
// its share links and the tests read one list. Each scene has its own
// palettes and frames; the light and the sky are shared.

/** The hero scenes, in the picker's order. */
export const HERO_IDS = [
  "seasons",
  "flowers",
  "village",
  "cake",
  "lighthouse",
  "samosa",
  "pizza",
  "diwali",
  "bengaluru",
  "backwaters",
  "bonsai",
  "biryani",
  "dosa",
  "chai",
  "burger",
  "ramen",
  "sweets",
  "holi",
  "eid",
  "pongal",
  "onam",
  "lunar",
  "halloween",
  "wedding",
  "balloons",
  "monsoon",
  "beach",
  "sunflower",
  "lotus",
  "cactus",
  "banyan",
  "rajasthan",
  "kashmir",
  "goa",
  "gujarat",
  "tamil-nadu",
  "punjab",
  "sikkim-tea",
  "himachal",
  "delhi",
  "west-bengal",
  "mumbai",
  "jaipur",
  "paris",
  "new-york",
  "tokyo",
  "london",
  "carousel",
  "hot-air-balloons",
  "castle",
  "rocket",
  "treasure-island",
] as const;
export type HeroId = (typeof HERO_IDS)[number];

/**
 * The scenes on the page in this release, in the picker's order. The
 * picker, the page's default, share links and the embed, Shuffle, the
 * page's counts and the copy the browser gets read this list; every other
 * scene stays in code and in its tests, and a link to one opens the default
 * scene. A later release adds an id here and nothing else; taking one out
 * (pizza, if it isn't ready) is the same one edit, and the tests follow.
 * The castle stays first: it's the default.
 */
export const RELEASED_SCENES = [
  "castle",
  "pizza",
  "diwali",
  "cake",
  "lighthouse",
  "flowers",
  "village",
  "chai",
  "bengaluru",
  "rocket",
] as const satisfies readonly HeroId[];
export type ReleasedSceneId = (typeof RELEASED_SCENES)[number];

/** Whether `value` is a scene on the page in this release. */
export const isReleasedScene = (value: unknown): value is ReleasedSceneId =>
  (RELEASED_SCENES as readonly unknown[]).includes(value);

/**
 * The released scenes' names and lines (`qrScenes.scenes.<id>`), the only
 * scenes' copy a page sends the browser.
 */
export const RELEASED_SCENE_MESSAGES = RELEASED_SCENES.map(
  (id) => `qrScenes.scenes.${id}`,
);

/** Light: the scene's mood at an angle; it eases to a readable top light as it faces you. */
export const LIGHT_IDS = ["day", "golden", "night"] as const;
export type LightId = (typeof LIGHT_IDS)[number];

/** Gentle things in the air at an angle; thinned to nothing as it faces you. */
export const SKY_IDS = [
  "none",
  "snow",
  "petals",
  "leaves",
  "fireflies",
] as const;
export type SkyId = (typeof SKY_IDS)[number];

/**
 * The studio behind the scene (stage.ts drawBackdrop): a soft radial
 * gradient, lighter behind the hero, and a faint floor fading into it. It
 * never reaches the framed square, so it can't change what scans.
 */
export const BACKDROP_IDS = [
  "paper",
  "mist",
  "blush",
  "sage",
  "dusk",
  "night",
] as const;
export type BackdropId = (typeof BACKDROP_IDS)[number];

/** The backdrop each light suggests when it's picked (the backdrop can still be changed after). */
export const LIGHT_BACKDROPS: Record<LightId, BackdropId> = {
  day: "paper",
  golden: "blush",
  night: "night",
};

/** Each scene's palettes (the first is "mixed") and frames, by id. */
export const HERO_CHOICES = {
  village: {
    colours: ["mixed", "terracotta", "slate"],
    frames: ["plain"],
    defaults: { colour: "mixed", frame: "plain", light: "day", sky: "none" },
  },
  cake: {
    colours: ["chocolate", "berry", "pistachio"],
    frames: ["plain"],
    defaults: {
      colour: "chocolate",
      frame: "plain",
      light: "golden",
      sky: "none",
    },
  },
  flowers: {
    colours: ["rose", "lilac", "sunset"],
    frames: ["plain"],
    defaults: {
      colour: "rose",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  lighthouse: {
    colours: ["classic", "teal", "sunset"],
    frames: ["plain"],
    defaults: {
      colour: "classic",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },

  samosa: {
    colours: ["brass", "chutney", "tamarind"],
    frames: ["plain"],
    defaults: {
      colour: "brass",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  pizza: {
    colours: ["tomato", "basil", "truffle"],
    frames: ["plain"],
    defaults: {
      colour: "tomato",
      frame: "plain",
      light: "golden",
      sky: "none",
    },
  },
  diwali: {
    colours: ["kumkum", "peacock", "marigold"],
    frames: ["plain"],
    defaults: {
      colour: "kumkum",
      frame: "plain",
      light: "night",
      sky: "none",
    },
  },
  bengaluru: {
    colours: ["raintree", "gulmohar", "jacaranda"],
    frames: ["fine"],
    defaults: {
      colour: "raintree",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  backwaters: {
    colours: ["monsoon", "lagoon", "paddy"],
    frames: ["plain"],
    defaults: {
      colour: "monsoon",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  bonsai: {
    colours: ["juniper", "maple", "blossom"],
    frames: ["plain"],
    defaults: {
      colour: "juniper",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  biryani: {
    colours: ["saffron", "mint", "kokum"],
    frames: ["plain"],
    defaults: {
      colour: "saffron",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  dosa: {
    colours: ["leaf", "ghee", "chilli"],
    frames: ["plain"],
    defaults: {
      colour: "leaf",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  chai: {
    colours: ["masala", "elaichi", "kulhad"],
    frames: ["plain"],
    defaults: {
      colour: "masala",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  burger: {
    colours: ["classic", "garden", "smoky"],
    frames: ["plain"],
    defaults: {
      colour: "classic",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  ramen: {
    colours: ["shoyu", "miso", "spicy"],
    frames: ["plain"],
    defaults: {
      colour: "shoyu",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  sweets: {
    colours: ["kesar", "pista", "rose"],
    frames: ["plain"],
    defaults: {
      colour: "kesar",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  holi: {
    colours: ["gulal", "sunshine", "teal"],
    frames: ["plain"],
    defaults: {
      colour: "gulal",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  eid: {
    colours: ["sapphire", "turquoise", "amethyst"],
    frames: ["plain"],
    defaults: {
      colour: "sapphire",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  pongal: {
    colours: ["terracotta", "turmeric", "leaf"],
    frames: ["plain"],
    defaults: {
      colour: "terracotta",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  onam: {
    colours: ["marigold", "chethi", "vadamalli"],
    frames: ["plain"],
    defaults: {
      colour: "marigold",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  lunar: {
    colours: ["crimson", "amber", "jade"],
    frames: ["plain"],
    defaults: {
      colour: "crimson",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  halloween: {
    colours: ["pumpkin", "midnight", "moss"],
    frames: ["plain"],
    defaults: {
      colour: "pumpkin",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  wedding: {
    colours: ["rose", "marigold", "ivory"],
    frames: ["plain"],
    defaults: {
      colour: "rose",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  balloons: {
    colours: ["candy", "ocean", "citrus"],
    frames: ["plain"],
    defaults: {
      colour: "candy",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },

  monsoon: {
    colours: ["rain", "emerald", "slate"],
    frames: ["plain"],
    defaults: {
      colour: "rain",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  beach: {
    colours: ["lagoon", "coral", "deep"],
    frames: ["plain"],
    defaults: {
      colour: "lagoon",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },

  sunflower: {
    colours: ["meadow", "gold", "sky"],
    frames: ["plain"],
    defaults: {
      colour: "meadow",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },

  lotus: {
    colours: ["teal", "jade", "dusk"],
    frames: ["plain"],
    defaults: {
      colour: "teal",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },

  cactus: {
    colours: ["desert", "sage", "sunset"],
    frames: ["plain"],
    defaults: {
      colour: "desert",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  banyan: {
    colours: ["forest", "olive", "rust"],
    frames: ["plain"],
    defaults: {
      colour: "forest",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  rajasthan: {
    colours: ["sandstone", "rose", "indigo"],
    frames: ["plain"],
    defaults: {
      colour: "sandstone",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  kashmir: {
    colours: ["saffron", "dawn", "summer"],
    frames: ["plain"],
    defaults: {
      colour: "saffron",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  goa: {
    colours: ["sea", "lagoon", "palm"],
    frames: ["plain"],
    defaults: {
      colour: "sea",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  gujarat: {
    colours: ["sandstone", "indigo", "rose"],
    frames: ["plain"],
    defaults: {
      colour: "sandstone",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  "tamil-nadu": {
    colours: ["earth", "indigo", "leaf"],
    frames: ["plain"],
    defaults: {
      colour: "earth",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  punjab: {
    colours: ["soil", "indigo", "phulkari"],
    frames: ["plain"],
    defaults: {
      colour: "soil",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  "sikkim-tea": {
    colours: ["tea", "mist", "rhododendron"],
    frames: ["plain"],
    defaults: {
      colour: "tea",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  himachal: {
    colours: ["pine", "snow", "autumn"],
    frames: ["plain"],
    defaults: {
      colour: "pine",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  delhi: {
    colours: ["sandstone", "lawn", "indigo", "dusk", "winter", "marigold"],
    frames: ["fine"],
    defaults: {
      colour: "sandstone",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  "west-bengal": {
    colours: ["leaf", "indigo", "teal"],
    frames: ["plain"],
    defaults: {
      colour: "leaf",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
  mumbai: {
    colours: ["dusk", "slate", "palm", "coral", "ochre", "teal"],
    frames: ["fine"],
    defaults: {
      colour: "dusk",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  jaipur: {
    colours: ["sky", "indigo", "teal", "emerald", "saffron", "plum"],
    frames: ["fine"],
    defaults: {
      colour: "sky",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  paris: {
    colours: ["slate", "garden", "bordeaux", "bronze", "plum", "teal"],
    frames: ["fine"],
    defaults: {
      colour: "slate",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  "new-york": {
    colours: ["midnight", "brownstone", "hudson", "park", "theatre", "dusk"],
    frames: ["fine"],
    defaults: {
      colour: "midnight",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  tokyo: {
    colours: ["indigo", "matcha", "sakura", "persimmon", "wisteria", "celadon"],
    frames: ["fine"],
    defaults: {
      colour: "indigo",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  london: {
    colours: ["thames", "rain", "brick", "park", "ale", "dusk"],
    frames: ["fine"],
    defaults: {
      colour: "thames",
      frame: "fine",
      light: "day",
      sky: "none",
    },
  },
  carousel: {
    colours: ["ruby", "lagoon", "plum"],
    frames: ["plain"],
    defaults: {
      colour: "ruby",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },

  "hot-air-balloons": {
    colours: ["sky", "dawn", "harvest"],
    frames: ["plain"],
    defaults: {
      colour: "sky",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },

  castle: {
    colours: ["royal", "rose", "teal"],
    frames: ["plain"],
    defaults: {
      colour: "royal",
      frame: "plain",
      light: "golden",
      sky: "none",
    },
  },

  rocket: {
    colours: ["night", "mars", "nebula"],
    frames: ["plain"],
    defaults: {
      colour: "night",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },

  "treasure-island": {
    colours: ["lagoon", "ocean", "sunset"],
    frames: ["plain"],
    defaults: {
      colour: "lagoon",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },

  seasons: {
    colours: ["spring", "summer", "autumn", "winter"],
    frames: ["plain"],
    defaults: {
      colour: "spring",
      frame: "plain",
      light: "day",
      sky: "none",
    },
  },
} as const satisfies Record<
  HeroId,
  {
    colours: readonly string[];
    defaults: { colour: string; frame: string; light: LightId; sky: SkyId };
    frames: readonly string[];
  }
>;

export interface SceneChoice {
  backdrop: BackdropId;
  colour: string;
  frame: string;
  /**
   * A generated scene's public id (Generate, components/scene/generate):
   * when set, the scene drawn is that one and `scene` is only the built-in
   * scene to fall back to when it can't be shown.
   */
  gen?: string;
  light: LightId;
  /** A generated scene's safety level (`gen` only): the picture its scan check settled on */
  safety?: SafetyLevel;
  scene: HeroId;
  sky: SkyId;
}

/**
 * A generated scene's safety levels, the scan check's ladder: 0 as the AI
 * wrote it, 1 to 3 each plainer than the last (generate spec, section 2).
 */
export const SAFETY_LEVELS = [0, 1, 2, 3] as const;
export type SafetyLevel = (typeof SAFETY_LEVELS)[number];
export const MAX_SAFETY: SafetyLevel = 3;

/** A whole number in 0..3, else 0. */
export function toSafetyLevel(value: unknown): SafetyLevel {
  return (SAFETY_LEVELS as readonly unknown[]).includes(value)
    ? (value as SafetyLevel)
    : 0;
}

/** A generated scene's palettes by their place in its spec: `p0`, `p1`, `p2`. */
export const GENERATED_COLOURS = ["p0", "p1", "p2"] as const;
export type GeneratedColour = (typeof GENERATED_COLOURS)[number];
export const isGeneratedColour = (value: unknown): value is GeneratedColour =>
  (GENERATED_COLOURS as readonly unknown[]).includes(value);

/**
 * A generated scene's definition id: the stage seeds its picture from
 * `${id}:${link}`, so the page and the server's scan check build with this.
 */
export const generatedDefinitionId = (publicId: string) => `gen:${publicId}`;

/**
 * What the stage caches a generated scene's picture under (and the scan
 * score names it by): one per safety level, since every level has the same
 * definition id and seed but draws a different picture.
 */
export const generatedSceneKey = (publicId: string, safety: SafetyLevel) =>
  `${generatedDefinitionId(publicId)}:s${safety}`;

/** The picture a choice draws, as the stage names it (stage.ts CodePixels.drawn.scene). */
export const sceneDrawKey = (choice: SceneChoice): string =>
  choice.gen ? generatedSceneKey(choice.gen, choice.safety ?? 0) : choice.scene;

/**
 * A generated scene's choice: its palette (`p0`…), a light (day, golden or
 * night, as the islands offer; the server's scan check holds every one), a
 * backdrop and the safety level; no sky from the stage and the kit's one
 * frame (a generated scene brings its own air, with motion on only).
 * `scene` is the built-in scene the page falls back to.
 */
export function generatedChoice(
  publicId: string,
  {
    backdrop,
    colour = "p0",
    light = "day",
    safety = 0,
  }: {
    backdrop?: BackdropId;
    colour?: string;
    light?: string;
    safety?: SafetyLevel;
  } = {},
): SceneChoice {
  const base = defaultChoice(DEFAULT_HERO);
  return {
    ...base,
    backdrop: backdrop ?? base.backdrop,
    colour: isGeneratedColour(colour) ? colour : "p0",
    frame: "fine",
    gen: publicId,
    light: (LIGHT_IDS as readonly string[]).includes(light)
      ? (light as LightId)
      : "day",
    safety,
    sky: "none",
  };
}

/** The scene a page opens on (one of RELEASED_SCENES). */
export const DEFAULT_HERO: ReleasedSceneId = "castle";

/**
 * The picture-first scenes: one plain light and nothing in the air (the
 * stage draws them calm), so the editor offers neither for them.
 */
export const PLAIN_HEROES: readonly HeroId[] = [
  "delhi",
  "mumbai",
  "jaipur",
  "paris",
  "new-york",
  "tokyo",
  "london",
];
export const isPlainHero = (scene: HeroId) => PLAIN_HEROES.includes(scene);

/**
 * Scenes in the organic look, which bring their own light and air (a
 * season's weather, a pizza's steam, a village's chimney smoke, Diwali's
 * flames): the stage draws them calm too, so the editor offers neither for
 * them either.
 */
export const WEATHER_HEROES: readonly HeroId[] = [
  "bonsai",
  "cactus",
  "banyan",
  "kashmir",
  "sikkim-tea",
  "himachal",
  "onam",
  "monsoon",
  "seasons",
  "samosa",
  "biryani",
  "dosa",
  "ramen",
  "holi",
  "pongal",
  "lunar",
  "eid",
  "halloween",
  "wedding",
  "burger",
  "sweets",
  "backwaters",
  "rajasthan",
  "goa",
  "gujarat",
  "tamil-nadu",
  "punjab",
  "west-bengal",
  "balloons",
  "carousel",
  "hot-air-balloons",
  "treasure-island",
  "beach",
  "sunflower",
  "lotus",
];
export const hasOwnWeather = (scene: HeroId) => WEATHER_HEROES.includes(scene);

/**
 * Sky islands (scenes/island-kit.ts): the stage draws their sky and
 * clouds from the light and the backdrop, so the editor offers the light
 * (day, golden hour, night) and no sky of falling things.
 */
export const ISLAND_HEROES: readonly HeroId[] = [
  "pizza",
  "diwali",
  "castle",
  "cake",
  "flowers",
  "chai",
  "village",
  "lighthouse",
  "bengaluru",
  "rocket",
];
export const isIslandHero = (scene: HeroId) => ISLAND_HEROES.includes(scene);

/** A scene's default choice. */
export function defaultChoice(scene: HeroId = DEFAULT_HERO): SceneChoice {
  const defaults = HERO_CHOICES[scene].defaults;
  return { scene, ...defaults, backdrop: LIGHT_BACKDROPS[defaults.light] };
}

/** The combinations `ids` offer (scenes × their palettes × frames × lights × skies × backdrops). */
export const countCombinations = (ids: readonly HeroId[]) =>
  ids.reduce(
    (total, id) =>
      total +
      HERO_CHOICES[id].colours.length *
        HERO_CHOICES[id].frames.length *
        (isPlainHero(id) || hasOwnWeather(id)
          ? 1
          : isIslandHero(id)
            ? LIGHT_IDS.length
            : LIGHT_IDS.length * SKY_IDS.length) *
        BACKDROP_IDS.length,
    0,
  );

/** Every combination the editor offers: the released scenes' (countCombinations). */
export const COMBINATION_COUNT = countCombinations(RELEASED_SCENES);

export const isHeroId = (value: unknown): value is HeroId =>
  (HERO_IDS as readonly unknown[]).includes(value);

/**
 * A choice from loose values (a share link's query): unknown or missing
 * values fall back to the scene's defaults, one by one.
 */
export function resolveChoice(values: {
  backdrop?: string | null;
  colour?: string | null;
  frame?: string | null;
  light?: string | null;
  scene?: string | null;
  sky?: string | null;
}): SceneChoice {
  // A scene that isn't released (or isn't one) opens the default
  const scene = isReleasedScene(values.scene) ? values.scene : DEFAULT_HERO;
  const base = defaultChoice(scene);
  const { colours, frames } = HERO_CHOICES[scene];
  const pick = <T extends string>(
    list: readonly T[],
    value: unknown,
    fallback: T,
  ) => ((list as readonly unknown[]).includes(value) ? (value as T) : fallback);
  const light = pick(LIGHT_IDS, values.light, base.light);
  return {
    scene,
    colour: pick(colours as readonly string[], values.colour, base.colour),
    frame: pick(frames as readonly string[], values.frame, base.frame),
    light,
    sky: pick(SKY_IDS, values.sky, base.sky),
    // An older link without one: the backdrop its light suggests
    backdrop: pick(BACKDROP_IDS, values.backdrop, LIGHT_BACKDROPS[light]),
  };
}

/** A random combination (the editor's Shuffle), from `rand` in [0, 1). */
export function shuffleChoice(rand: () => number = Math.random): SceneChoice {
  const one = <T>(list: readonly T[]) =>
    list[Math.floor(rand() * list.length)] as T;
  const scene = one(RELEASED_SCENES);
  const { colours, frames } = HERO_CHOICES[scene];
  return {
    scene,
    colour: one(colours as readonly string[]),
    frame: one(frames as readonly string[]),
    light: one(LIGHT_IDS),
    sky: one(SKY_IDS),
    backdrop: one(BACKDROP_IDS),
  };
}
