// Generate's vocabulary, as data: the grounds, parts, eyes and landmarks a
// generated scene is built from. Every one is a piece of a live QR Sekai
// scene and is drawn by that scene's own code (./world-parts.ts maps each id
// to it; the scenes export them, nothing about how they draw changed). Pure
// and small, so the spec (./spec.ts), the sanitiser and the prompt can read
// it on the server and the client without loading any scene.
//
// A generated scene stands on one ground: a live scene's island with its
// eyes, timing and alignment pieces, quiet zone, rim and what stands round
// it. It fills its rectangles with parts of that ground and, for places, a
// few parts of other place grounds (`also`), drawn in their own ground's
// colours. It may carry its ground's landmark in the middle when the
// description names it. No ground floats: the sky is the castle's alone.

export type Size = 1 | 2 | 3 | 4;
export const SIZES: readonly Size[] = [1, 2, 3, 4];

export const GROUND_IDS = [
  "dish",
  "cake",
  "tray",
  "square",
  "garden",
  "terraces",
  "headland",
  "park",
  "site",
] as const;
export type GroundId = (typeof GROUND_IDS)[number];

/** Food is real food at real size; a place is ground people walk on. */
export const WORLD_KINDS = ["food", "place"] as const;
export type WorldKind = (typeof WORLD_KINDS)[number];

/** Where a ground stands (island-sky.ts): never "sky", the castle's alone. */
export const WORLD_SETTINGS = [
  "counter",
  "town",
  "land",
  "valley",
  "sea",
  "city",
  "coast",
] as const;
export type WorldSetting = (typeof WORLD_SETTINGS)[number];

export interface GroundVocab {
  id: GroundId;
  /** The live scene it is */
  scene: string;
  kind: WorldKind;
  setting: WorldSetting;
  /** What a person would call it (the model reads it) */
  label: string;
  /** The live scene's three palettes, by their names in its theme */
  looks: readonly [string, string, string];
  /** The eye it draws with a landmark when the spec names none it can take */
  eye: EyeId;
  /** The eye it draws without a landmark when the spec names none it can take */
  eyeAlone: EyeId | null;
  /** Can be dressed for a festival (strings of lights, garlands, fireworks past the code) */
  festive: boolean;
  /** The landmark it always carries (the launch site is its rocket's) */
  needs?: CentreId;
}

export const GROUNDS: Record<GroundId, GroundVocab> = {
  dish: {
    id: "dish",
    scene: "pizza",
    kind: "food",
    setting: "counter",
    label: "a pizza on a board in a kitchen",
    looks: ["tomato", "basil", "truffle"],
    eye: "pepperoni-heap",
    eyeAlone: "pepperoni-heap",
    festive: false,
  },
  cake: {
    id: "cake",
    scene: "cake",
    kind: "food",
    setting: "counter",
    label: "a frosted cake on a stand at a party table",
    looks: ["chocolate", "berry", "pistachio"],
    eye: "berry-heap",
    eyeAlone: "berry-heap",
    festive: false,
  },
  tray: {
    id: "tray",
    scene: "chai",
    kind: "food",
    setting: "counter",
    label: "an enamel tray of chai things at a tea stall",
    looks: ["masala", "elaichi", "kulhad"],
    eye: "tea-tray",
    eyeAlone: "tea-tray",
    festive: false,
  },
  square: {
    id: "square",
    scene: "diwali",
    kind: "place",
    setting: "town",
    label: "a paved town square, an old town all round it at dusk",
    looks: ["kumkum", "peacock", "marigold"],
    eye: "haveli-court",
    eyeAlone: "haveli-court",
    festive: true,
  },
  garden: {
    id: "garden",
    scene: "flowers",
    kind: "place",
    setting: "land",
    label: "a walled flower garden in open country",
    looks: ["rose", "lilac", "sunset"],
    eye: "yew-room",
    eyeAlone: "yew-room",
    festive: false,
  },
  terraces: {
    id: "terraces",
    scene: "village",
    kind: "place",
    setting: "valley",
    label: "a hill village on terraces in a green valley",
    looks: ["mixed", "terracotta", "slate"],
    eye: "stone-yard",
    eyeAlone: "yew-room",
    festive: false,
  },
  headland: {
    id: "headland",
    scene: "lighthouse",
    kind: "place",
    setting: "sea",
    label: "a granite headland with a few cottages, in the open sea",
    looks: ["classic", "teal", "sunset"],
    eye: "granite-yard",
    eyeAlone: "granite-yard",
    festive: false,
  },
  park: {
    id: "park",
    scene: "bengaluru",
    kind: "place",
    setting: "city",
    label: "a city park with the city's blocks round it",
    looks: ["raintree", "gulmohar", "jacaranda"],
    eye: "hedge-pond",
    eyeAlone: "yew-room",
    festive: false,
  },
  site: {
    id: "site",
    scene: "rocket",
    kind: "place",
    setting: "coast",
    label: "a launch site of pads and hangars on a coast",
    looks: ["night", "mars", "nebula"],
    eye: "blast-pit",
    eyeAlone: null,
    festive: false,
    needs: "rocket",
  },
};

/** Every ground's looks, as one list (the model picks one for each palette). */
export const LOOK_IDS = [
  ...new Set(GROUND_IDS.flatMap((g) => GROUNDS[g].looks)),
] as [string, ...string[]];

// ---------------------------------------------------------------- parts

export interface PartVocab {
  id: string;
  /** Its own ground: the colours it paints with */
  home: GroundId;
  side: "dark" | "light";
  /** The rectangle sizes it fills, as its live scene uses it */
  sizes: readonly Size[];
  /** Other place grounds it may stand on */
  also?: readonly GroundId[];
  /** Stands well above the ground: kept off the eyes' surroundings when there's no landmark */
  tall?: boolean;
  /** What it is, for the model */
  label: string;
  /**
   * The most of its side's rectangles of a size it may fill (0 to 1), for a
   * part with many triangles: the long link at the angle stays under the
   * island kit's 2.5 M (world-adapter.ts tableOf). Measured in Node, one part
   * filling every dark (or light) rectangle of a cake on the long link:
   * blackberries 1.23 M triangles, cream rosettes 0.99 M, meringues 0.88 M,
   * chocolate squares 0.42 M.
   */
  maxShare?: number;
}

const ALL: readonly Size[] = [1, 2, 3, 4];
const v = (
  id: string,
  home: GroundId,
  side: "dark" | "light",
  sizes: readonly Size[],
  label: string,
  extra: Pick<PartVocab, "also" | "tall" | "maxShare"> = {},
): PartVocab => ({ id, home, side, sizes, label, ...extra });

export const PARTS: readonly PartVocab[] = [
  // The pizza
  v("pepperoni", "dish", "dark", ALL, "pepperoni slices"),
  v("black-olives", "dish", "dark", ALL, "black olive rings"),
  v("basil-leaves", "dish", "dark", ALL, "basil leaves"),
  v("sausage", "dish", "dark", [1, 2, 4], "sausage crumbs"),
  v("green-peppers", "dish", "dark", [1, 2, 3], "green pepper strips"),
  v("red-onion", "dish", "dark", [1], "red onion"),
  v("charred-crust", "dish", "dark", [1], "charred bubbles"),
  v("melted-cheese", "dish", "light", ALL, "melted cheese"),
  v("mushrooms", "dish", "light", ALL, "sliced mushrooms"),
  v("onion-rings", "dish", "light", [1, 2, 3], "white onion rings"),
  v("yellow-peppers", "dish", "light", [1, 2], "yellow pepper strips"),
  v("mozzarella", "dish", "light", ALL, "torn mozzarella"),
  v("olive-oil", "dish", "light", [1, 2], "a drizzle of oil"),
  // The cake
  v("blueberries", "cake", "dark", [1, 2, 3], "blueberries"),
  v("blackberries", "cake", "dark", [1, 2, 4], "blackberries", {
    maxShare: 0.05,
  }),
  v("cherries", "cake", "dark", [1, 2, 4], "dark cherries"),
  v("chocolate-curls", "cake", "dark", [2, 3], "dark chocolate curls"),
  v("chocolate-squares", "cake", "dark", ALL, "chocolate squares"),
  v("truffles", "cake", "dark", [1, 4], "chocolate truffles"),
  v("chocolate-chips", "cake", "dark", [1, 2], "chocolate chips"),
  v("mixed-fruit", "cake", "dark", [3, 4], "berries and fruit heaped"),
  v("buttercream", "cake", "light", ALL, "piped buttercream"),
  v("sugar-pearls", "cake", "light", [1, 2, 3], "sugar pearls"),
  v("meringues", "cake", "light", ALL, "meringue kisses", { maxShare: 0.15 }),
  v("cream-rosettes", "cake", "light", [1, 2, 4], "cream rosettes", {
    maxShare: 0.15,
  }),
  v("marshmallows", "cake", "light", [1], "marshmallows"),
  v("white-chocolate", "cake", "light", [2, 3], "white chocolate curls"),
  v("macarons", "cake", "light", [4], "pale macarons"),
  // The chai tray
  v("tea-glasses", "tray", "dark", ALL, "glasses of dark chai"),
  v("cloves", "tray", "dark", [1, 2], "piles of cloves"),
  v("tea-leaves", "tray", "dark", ALL, "heaps of tea leaves"),
  v("jaggery", "tray", "dark", ALL, "jaggery lumps"),
  v("star-anise", "tray", "dark", [1], "star anise"),
  v("cinnamon", "tray", "dark", [2, 3, 4], "cinnamon sticks"),
  v("sugar-cubes", "tray", "light", ALL, "sugar cubes"),
  v("bare-enamel", "tray", "light", [1, 2, 3], "the bare enamel tray"),
  v("milk-cups", "tray", "light", [1, 2, 4], "cups of milk"),
  v("biscuits", "tray", "light", [1, 2, 3], "stacked biscuits"),
  v("sugar-bowls", "tray", "light", [1, 4], "bowls of sugar"),
  v("rusks", "tray", "light", [2, 3, 4], "rusks"),
  // The town square
  v("clay-lamps", "square", "dark", [1, 2, 3], "rows of small clay oil lamps"),
  v("neem-trees", "square", "dark", [1, 2, 3], "neem trees", { tall: true }),
  v("bushes", "square", "dark", [1], "round bushes"),
  v("potted-shrubs", "square", "dark", [1], "shrubs in pots"),
  v("lantern-posts", "square", "dark", [1], "lantern posts", { tall: true }),
  v("town-houses", "square", "dark", [2, 3, 4], "town houses with dark roofs", {
    tall: true,
  }),
  v("brass-bowls", "square", "dark", [2, 4], "wide brass bowls of flowers"),
  v(
    "rangoli",
    "square",
    "light",
    ALL,
    "coloured powder patterns on the paving",
  ),
  v("pale-lamps", "square", "light", [1], "pale clay lamps"),
  v("sweets", "square", "light", [1], "trays of sweets"),
  v("street-lamps", "square", "light", [1], "street lamps", { tall: true }),
  v("pale-houses", "square", "light", ALL, "whitewashed houses", {
    tall: true,
  }),
  v("stalls", "square", "light", [2, 3, 4], "stalls under awnings", {
    tall: true,
  }),
  // The flower garden
  v("rose-beds", "garden", "dark", ALL, "beds of red roses", {
    also: ["park", "terraces", "square"],
  }),
  v("salvia-beds", "garden", "dark", ALL, "beds of salvia", {
    also: ["park", "terraces"],
  }),
  v("dahlia-beds", "garden", "dark", ALL, "beds of dahlias", {
    also: ["park", "terraces", "square"],
  }),
  v("tulip-beds", "garden", "dark", ALL, "beds of tulips", {
    also: ["park", "terraces", "square"],
  }),
  v("mixed-beds", "garden", "dark", [2, 3, 4], "mixed borders"),
  v("gravel-paths", "garden", "light", ALL, "pale gravel paths", {
    also: ["park"],
  }),
  v("white-roses", "garden", "light", ALL, "white roses", {
    also: ["park", "terraces"],
  }),
  v("cream-tulips", "garden", "light", ALL, "cream tulips", {
    also: ["park", "terraces"],
  }),
  v("cosmos", "garden", "light", ALL, "pale cosmos", {
    also: ["park", "terraces"],
  }),
  v("babys-breath", "garden", "light", ALL, "clouds of baby's breath"),
  v("beehives", "garden", "light", [1], "white beehives"),
  v("birdbaths", "garden", "light", [1], "stone birdbaths"),
  v("rose-standards", "garden", "light", [1], "standard roses"),
  v("garden-benches", "garden", "light", [2, 3], "garden benches"),
  v("blossom-trees", "garden", "light", [4], "a big blossom tree", {
    tall: true,
  }),
  v("gazebo", "garden", "light", [4], "a white gazebo", { tall: true }),
  // The hill village
  v("cottages", "terraces", "dark", ALL, "cottages", { tall: true }),
  v("orchard", "terraces", "dark", [1, 2, 3], "fruit trees", {
    tall: true,
    also: ["garden", "square"],
  }),
  v("vegetable-rows", "terraces", "dark", [1, 2], "rows of vegetables", {
    also: ["garden"],
  }),
  v("village-lanes", "terraces", "dark", [2, 3, 4], "dark cobbled lanes"),
  v("barns", "terraces", "dark", [3, 4], "barns", { tall: true }),
  v("cobbles", "terraces", "light", ALL, "pale cobbles"),
  v("hay-bales", "terraces", "light", [1, 2], "hay bales", {
    also: ["headland", "garden"],
  }),
  v("village-green", "terraces", "light", [1], "a small village square"),
  v("thatched-cottages", "terraces", "light", ALL, "thatched cottages", {
    tall: true,
  }),
  v("market", "terraces", "light", ALL, "market stalls", {
    tall: true,
    also: ["square", "park"],
  }),
  v("wells", "terraces", "light", [2, 3, 4], "stone wells"),
  v("blossom-tree", "terraces", "light", [4], "a big blossom tree", {
    tall: true,
  }),
  // The headland
  v("heather", "headland", "dark", ALL, "heather", { also: ["terraces"] }),
  v("gorse", "headland", "dark", ALL, "gorse bushes", { also: ["terraces"] }),
  v("granite-tors", "headland", "dark", ALL, "granite tors"),
  v("slate-cottages", "headland", "dark", [1, 2], "slate-roofed cottages", {
    tall: true,
  }),
  v("tar-sheds", "headland", "dark", [2], "tarred sheds", { tall: true }),
  v("crofts", "headland", "dark", [3, 4], "crofts", { tall: true }),
  v("flagstones", "headland", "light", [1, 2, 3], "granite flagstones"),
  v("thrift", "headland", "light", ALL, "sea thrift"),
  v("sheep", "headland", "light", ALL, "sheep", {
    also: ["terraces", "garden"],
  }),
  v("lobster-pots", "headland", "light", [1, 2], "lobster pots"),
  v("rowing-boats", "headland", "light", [2, 3, 4], "rowing boats drawn up"),
  v("washing-lines", "headland", "light", [2, 3, 4], "washing on lines"),
  v("whitewashed-stores", "headland", "light", [3, 4], "whitewashed stores", {
    tall: true,
  }),
  // The city park
  v("rain-trees", "park", "dark", [1, 2, 3], "rain trees", {
    tall: true,
    also: ["garden", "square"],
  }),
  v("great-tree", "park", "dark", [4], "one great rain tree", { tall: true }),
  v("clipped-shrubs", "park", "dark", [1], "clipped shrubs"),
  v("kiosks", "park", "dark", [1], "small kiosks", { tall: true }),
  v("lily-ponds", "park", "dark", ALL, "lily ponds", {
    also: ["garden", "square"],
  }),
  v("hedges", "park", "dark", [2, 3], "hedge rows", { also: ["garden"] }),
  v("pergolas", "park", "dark", [2, 3], "pergolas under bougainvillea", {
    tall: true,
  }),
  v("tiled-bungalows", "park", "dark", [4], "tiled bungalows", { tall: true }),
  v("pink-trees", "park", "light", [1, 2, 3], "pink flowering trees", {
    tall: true,
    also: ["garden", "square"],
  }),
  v("lilac-trees", "park", "light", ALL, "lilac flowering trees", {
    tall: true,
    also: ["garden", "square"],
  }),
  v("white-beds", "park", "light", ALL, "beds of white flowers"),
  v("park-benches", "park", "light", [1, 2, 3], "park benches", {
    also: ["garden", "square"],
  }),
  v("paving", "park", "light", [1, 2, 3], "open paving"),
  v("coconut-carts", "park", "light", [1], "coconut carts"),
  v("white-bungalows", "park", "light", [4], "white bungalows", { tall: true }),
  v("bandstands", "park", "light", [4], "a bandstand", { tall: true }),
  // The launch site
  v("fuel-tanks", "site", "dark", [1], "fuel tanks", { tall: true }),
  v("solar-panels", "site", "dark", ALL, "solar panels"),
  v("huts", "site", "dark", [1], "huts", { tall: true }),
  v("tanks-and-huts", "site", "dark", [2, 3], "tanks and huts", { tall: true }),
  v("hangars", "site", "dark", [4], "hangars", { tall: true }),
  v("radar-dishes", "site", "light", [1, 2, 3], "radar dishes", { tall: true }),
  v("observatory-domes", "site", "light", [1, 4], "white domes", {
    tall: true,
  }),
  v("launch-pad", "site", "light", [1, 2, 3], "open concrete"),
  v("pipe-runs", "site", "light", [2, 3], "runs of white pipes"),
  v("concrete-pads", "site", "light", [4], "concrete pads"),
];

export const PART_IDS = PARTS.map((p) => p.id) as [string, ...string[]];
/** The parts for the code's dark modules, and those for its light ones: the model's two lists */
export const DARK_PART_IDS = PARTS.filter((p) => p.side === "dark").map(
  (p) => p.id,
) as [string, ...string[]];
export const LIGHT_PART_IDS = PARTS.filter((p) => p.side === "light").map(
  (p) => p.id,
) as [string, ...string[]];
const PARTS_BY_ID = new Map(PARTS.map((p) => [p.id, p]));

export function partVocab(id: string): PartVocab | undefined {
  return PARTS_BY_ID.get(id);
}

/** Whether an eye may be drawn on a ground, with or without a landmark. */
export function eyeFits(
  eye: EyeId,
  ground: GroundId,
  landmark: boolean,
): boolean {
  const vocab = EYES[eye];
  return landmark
    ? vocab.grounds.includes(ground)
    : vocab.alone.includes(ground);
}

/** Whether a part may stand on a ground. */
export function partFits(p: PartVocab, ground: GroundId): boolean {
  return p.home === ground || (p.also?.includes(ground) ?? false);
}

/** The parts a ground may use on one side. */
export function partsFor(
  ground: GroundId,
  side: "dark" | "light",
): PartVocab[] {
  return PARTS.filter((p) => p.side === side && partFits(p, ground));
}

// ---------------------------------------------------------------- eyes

export const EYE_IDS = [
  "pepperoni-heap",
  "berry-heap",
  "tea-tray",
  "haveli-court",
  "yew-room",
  "stone-yard",
  "granite-yard",
  "hedge-pond",
  "blast-pit",
] as const;
export type EyeId = (typeof EYE_IDS)[number];

export interface EyeVocab {
  id: EyeId;
  home: GroundId;
  /**
   * The grounds it's drawn on when a landmark stands in the middle (the
   * eyes are low then, the landmark 2.5 over the code), and its home. A tall
   * eye (the yew room's topiaries) would stand over a landmark.
   */
  grounds: readonly GroundId[];
  /**
   * The grounds where it stands up on its own, with no landmark: its core
   * over everything near it, as the kit's eye check measures (tests/scene/
   * generated-world.test.ts). A low eye (a pond, a pit) needs the landmark.
   */
  alone: readonly GroundId[];
  label: string;
}

/** Each a dark ring, a bare pale ring and a dark core, made of its ground's own things. */
export const EYES: Record<EyeId, EyeVocab> = {
  "pepperoni-heap": {
    id: "pepperoni-heap",
    home: "dish",
    grounds: ["dish"],
    alone: ["dish"],
    label: "pepperoni round a cheese courtyard, olives heaped in the middle",
  },
  "berry-heap": {
    id: "berry-heap",
    home: "cake",
    grounds: ["cake"],
    alone: ["cake"],
    label:
      "chocolate squares round a cream courtyard, berries heaped in the middle",
  },
  "tea-tray": {
    id: "tea-tray",
    home: "tray",
    grounds: ["tray"],
    alone: ["tray"],
    label: "a small iron tray with tea leaves heaped in its well",
  },
  "haveli-court": {
    id: "haveli-court",
    home: "square",
    grounds: ["square"],
    alone: ["square"],
    label:
      "a haveli's walls of lit windows round a courtyard with a rangoli, an old neem tree in the middle",
  },
  "yew-room": {
    id: "yew-room",
    home: "garden",
    grounds: ["garden"],
    alone: ["garden", "park", "terraces"],
    label: "a clipped yew hedge round a gravel court, a topiary in the middle",
  },
  "stone-yard": {
    id: "stone-yard",
    home: "terraces",
    grounds: ["terraces", "headland"],
    // Alone on the headland its core was 0.39 over the heather on the short
    // link, under the 0.4 the headland asks: only with the lighthouse
    alone: [],
    label:
      "a dry-stone wall round a threshing floor, a vegetable patch in the middle",
  },
  "granite-yard": {
    id: "granite-yard",
    home: "headland",
    grounds: ["headland", "terraces"],
    alone: ["headland"],
    label: "a whitewashed yard wall round a pale yard, boulders in the middle",
  },
  "hedge-pond": {
    id: "hedge-pond",
    home: "park",
    grounds: ["park"],
    alone: [],
    label: "a hedge round a pale granite court, a lily pond in the middle",
  },
  "blast-pit": {
    id: "blast-pit",
    home: "site",
    grounds: ["site"],
    alone: [],
    label:
      "a scorched concrete wall round a pale pad, a dark grate in the middle",
  },
};

// ---------------------------------------------------------------- landmarks

export const CENTRE_IDS = [
  "lighthouse",
  "windmill",
  "glasshouse",
  "rocket",
] as const;
export type CentreId = (typeof CENTRE_IDS)[number];

export interface CentreVocab {
  id: CentreId;
  ground: GroundId;
  label: string;
}

/**
 * The only landmarks a generated scene may carry: one at most, in the
 * middle of the code (cleared like a logo, scenes/centre-piece.ts), on its
 * own ground, and only when the description names it.
 */
export const CENTRES: Record<CentreId, CentreVocab> = {
  lighthouse: { id: "lighthouse", ground: "headland", label: "a lighthouse" },
  windmill: { id: "windmill", ground: "terraces", label: "a windmill" },
  glasshouse: {
    id: "glasshouse",
    ground: "park",
    label: "a Victorian glasshouse",
  },
  rocket: { id: "rocket", ground: "site", label: "a rocket on its launch pad" },
};
