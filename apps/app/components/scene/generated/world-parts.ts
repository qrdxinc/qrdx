import * as B from "../scenes/bengaluru";
import { bengaluruCity } from "../scenes/bengaluru-city";
import * as C from "../scenes/cake";
import type { CentreSlot } from "../scenes/centre-piece";
import * as T from "../scenes/chai";
import * as D from "../scenes/diwali";
import * as F from "../scenes/flowers";
import { flowersGarden } from "../scenes/flowers-garden";
import {
  bigBlossom,
  bush,
  darkHouse,
  type EyeSlot,
  type IslandSpec,
  type IslandTheme,
  type Kit,
  lamp,
  type Part,
  paleHouse,
  stall,
} from "../scenes/island-kit";
import { townSetting } from "../scenes/island-settings";
import * as L from "../scenes/lighthouse";
import { sea } from "../scenes/lighthouse-sea";
import * as P from "../scenes/pizza";
import * as R from "../scenes/rocket";
import { rocketSite } from "../scenes/rocket-site";
import type { SceneDefinition } from "../scenes/types";
import * as V from "../scenes/village";
import { valley } from "../scenes/village-valley";
import { haveliCourt } from "./haveli-court";
import { gulal, tomatoBasilEye, tomatoSlices } from "./world-own";
import { ashokaEye, parterreEye } from "./world-plans";
import {
  type CentreId,
  type EyeId,
  type GroundId,
  PARTS,
  type SurroundId,
} from "./world-vocab";

// What draws Generate's vocabulary (./world-vocab.ts): every id to the live
// scene's own code. The grounds are the live scenes' islands exactly as
// those scenes call `buildIsland` (their themes, eyes' surroundings, timing,
// alignment, quiet zone, rim and what stands round them), less any second
// landmark: the city park leaves out its tower and palace.

type Hooks = Pick<
  IslandSpec,
  "timing" | "align" | "quiet" | "apron" | "lightGround" | "groundLit"
>;

type Four<T> = readonly [T, T, T, T];

export interface GroundDraw {
  theme: IslandTheme;
  hooks: Hooks;
  /**
   * What stands round the code in the live scene, exactly as it draws it
   * (with the ground's own surroundings); `festive` dresses a town for a
   * festival
   */
  props: (k: Kit, festive: boolean) => void;
  /**
   * The ground's own body round the code, for other surroundings: a food's
   * edge and sides (a pizza's crust, a cake's sides); a place's edge is its
   * apron, so it has none
   */
  body?: (k: Kit) => void;
  /** The live scene's own angled view, where it has one */
  view?: NonNullable<SceneDefinition["island"]>["view"];
  /** The live scene's most-used dark part at each size: the fallback, and the ladder's plain dark */
  plainDark: Four<Part>;
  /** The live scene's most-used light part at each size: the fallback */
  plainLight: Four<Part>;
  /** The flattest light part at each size: the ladder's calm light */
  calmLight: Four<Part>;
  /** A low dark part and a flat light one, for rectangles close to an eye (no landmark) */
  lowDark: Part;
  lowLight: Part;
}

const none = () => undefined;

/**
 * How far a generated square's town reaches, in spans of the code and its
 * quiet zone (the live diwali's is 2.4): the houses far off in the haze go,
 * so a square with its heaviest parts stays under 2.5 M triangles at the
 * angle (Chrome on Metal, long link, 27 Dec: a festival square 2.89 M at
 * 2.4, 2.40 M at 1.5, 2.26 M at 1.3; the heaviest mix of parts 2.41 M at
 * 1.3). The town still fills the view to the haze.
 */
export const TOWN_REACH = 1.3;

export const GROUND_DRAWS: Record<GroundId, GroundDraw> = {
  dish: {
    theme: P.theme,
    hooks: {
      timing: P.oliveLine,
      align: P.rosette,
      quiet: P.quietCheese,
      apron: P.sauceRound,
      lightGround: none,
    },
    props: (k) => P.kitchen(k),
    plainDark: [P.pepperoni, P.pepperoni, P.pepperoni, P.pepperoni],
    plainLight: [P.cheese, P.cheese, P.cheese, P.cheese],
    calmLight: [P.cheese, P.cheese, P.cheese, P.cheese],
    lowDark: P.pepperoni,
    lowLight: P.cheese,
  },
  cake: {
    theme: C.theme,
    hooks: {
      timing: C.berryLine,
      align: C.berryRing,
      quiet: C.quietFrost,
      apron: C.plainRim,
      lightGround: none,
    },
    props: (k) => C.party(k),
    view: C.cake.island?.view,
    plainDark: [C.blueberries, C.curls, C.curls, C.cherries],
    plainLight: [C.buttercream, C.buttercream, C.buttercream, C.buttercream],
    calmLight: [C.buttercream, C.buttercream, C.buttercream, C.buttercream],
    lowDark: C.blueberries,
    lowLight: C.buttercream,
  },
  tray: {
    theme: T.theme,
    hooks: {
      timing: T.cloveLine,
      align: T.cloveRing,
      quiet: T.quietEnamel,
      apron: T.plainRim,
      lightGround: none,
    },
    props: (k) => T.stall(k),
    view: T.chai.island?.view,
    plainDark: [
      T.lean.tumblers,
      T.lean.tumblers,
      T.cinnamonBundle,
      T.lean.tumblers,
    ],
    plainLight: [
      T.lean.sugarStacks,
      T.lean.ruskStacks,
      T.lean.ruskStacks,
      T.lean.ruskStacks,
    ],
    calmLight: [T.enamel, T.enamel, T.enamel, T.lean.ruskStacks],
    lowDark: T.teaHeaps,
    lowLight: T.enamel,
  },
  square: {
    theme: D.theme,
    hooks: {
      timing: D.lanternsAndWalls,
      align: D.lampRing,
      quiet: D.quietFloor,
      apron: D.pavedEdge,
      lightGround: none,
    },
    props: (k, festive) => {
      townSetting(k, {
        rim: D.theme.rim,
        windows: [0.6, 1.4, 2.2],
        lights: [0.9, 1.4, 2.2],
        festival: festive,
        reach: TOWN_REACH,
      });
      if (festive) D.fireworks(k);
    },
    plainDark: [D.diyas, darkHouse, darkHouse, darkHouse],
    plainLight: [D.rangoli, D.rangoli, paleHouse, D.rangoli],
    calmLight: [D.rangoli, D.rangoli, D.rangoli, D.rangoli],
    lowDark: D.diyas,
    lowLight: D.rangoli,
  },
  garden: {
    theme: F.theme,
    hooks: {
      timing: F.timingPiece,
      align: F.roseRing,
      quiet: F.walk,
      groundLit: F.NIGHT,
      apron: (k, r, c, g) => flowersGarden.apron(k, r, c, g, F.theme.rim),
      lightGround: none,
    },
    props: (k) => flowersGarden.props(k, F.theme),
    plainDark: [F.roses, F.roses, F.roses, F.roses],
    plainLight: [F.gravel, F.gravel, F.gravel, F.gravel],
    calmLight: [F.gravel, F.gravel, F.gravel, F.gravel],
    lowDark: F.roses,
    lowLight: F.gravel,
  },
  terraces: {
    theme: V.theme,
    hooks: {
      timing: V.timingPiece,
      align: V.wellSquare,
      quiet: V.ringLane,
      groundLit: V.NIGHT,
      apron: (k, r, c, g) => valley.apron(k, r, c, g, V.theme.rim),
      lightGround: none,
    },
    props: (k) => valley.props(k, V.theme),
    plainDark: [V.houses, V.houses, V.houses, V.houses],
    plainLight: [V.cobbles, V.cobbles, V.cobbles, V.cobbles],
    calmLight: [V.cobbles, V.cobbles, V.cobbles, V.cobbles],
    lowDark: V.kitchen,
    lowLight: V.cobbles,
  },
  headland: {
    theme: L.theme,
    hooks: {
      timing: L.timingPiece,
      align: L.sheepfold,
      quiet: L.ringPath,
      groundLit: L.NIGHT,
      apron: (k, r, c, g) => sea.apron(k, r, c, g),
      lightGround: none,
    },
    props: (k) => sea.props(k),
    plainDark: [L.heather, L.cottages, L.croft, L.croft],
    plainLight: [L.flags, L.thrift, L.thrift, L.store],
    calmLight: [L.flags, L.flags, L.flags, L.thrift],
    lowDark: L.heather,
    lowLight: L.flags,
  },
  park: {
    theme: B.theme,
    hooks: {
      timing: B.avenue,
      align: B.bandstandRing,
      quiet: B.promenade,
      apron: B.parkEdge,
      lightGround: (k, s) => {
        B.cover(k, s.x0, s.z0, s.x1, s.z1, s.g, "walkTop");
        B.walk(k, s);
      },
    },
    // The live scene's tower and palace stay out: one landmark at most, in the middle
    props: (k) => bengaluruCity(k, { rim: B.theme.rim }),
    plainDark: [B.trees, B.trees, B.trees, B.bigTree],
    plainLight: [B.open, B.pinkTree, B.pinkTree, B.lilacTree],
    calmLight: [B.open, B.open, B.open, B.whiteBed],
    lowDark: B.pond,
    lowLight: B.open,
  },
  site: {
    theme: R.theme,
    hooks: {
      timing: R.timing,
      align: R.landingPad,
      quiet: R.apronQuiet,
      apron: R.rimOf,
      lightGround: (k, s) => R.slab(k, s.x0, s.z0, s.x1, s.z1, s.g),
    },
    props: (k) => rocketSite(k, { rim: R.theme.rim }),
    plainDark: [R.solarPanels, R.solarPanels, R.solarPanels, R.hangar],
    plainLight: [R.open, R.pipes, R.pipes, R.concretePad],
    calmLight: [R.open, R.open, R.open, R.concretePad],
    lowDark: R.solarPanels,
    lowLight: R.open,
  },
};

/** Every part id's drawing (./world-vocab.ts lists them). */
const PART_DRAWS: Record<string, Part> = {
  pepperoni: P.pepperoni,
  "black-olives": P.olives,
  "basil-leaves": P.basil,
  "tomato-slices": tomatoSlices,
  sausage: P.sausage,
  "green-peppers": P.peppers,
  "red-onion": P.redOnion,
  "charred-crust": P.charred,
  "melted-cheese": P.cheese,
  mushrooms: P.mushrooms,
  "onion-rings": P.onions,
  "yellow-peppers": P.yellowPepper,
  mozzarella: P.mozzarella,
  "olive-oil": P.oil,
  blueberries: C.blueberries,
  blackberries: C.blackberries,
  cherries: C.cherries,
  "chocolate-curls": C.curls,
  "chocolate-squares": C.squares,
  truffles: C.truffles,
  "chocolate-chips": C.chips,
  "mixed-fruit": C.fruit,
  buttercream: C.buttercream,
  "sugar-pearls": C.pearls,
  meringues: C.meringues,
  "cream-rosettes": C.rosettes,
  marshmallows: C.marshmallows,
  "white-chocolate": C.whiteCurls,
  macarons: C.macarons,
  "tea-glasses": T.lean.tumblers,
  cloves: T.lean.clovePiles,
  "tea-leaves": T.teaHeaps,
  jaggery: T.jaggery,
  "star-anise": T.lean.aniseHeaps,
  cinnamon: T.cinnamonBundle,
  "sugar-cubes": T.lean.sugarStacks,
  "bare-enamel": T.enamel,
  "milk-cups": T.lean.milkCups,
  biscuits: T.lean.biscuitStacks,
  "sugar-bowls": T.lean.sugarBowls,
  rusks: T.lean.ruskStacks,
  "clay-lamps": D.diyas,
  "neem-trees": D.trees,
  bushes: bush,
  "potted-shrubs": D.potted,
  "lantern-posts": D.lanternPost,
  "town-houses": darkHouse,
  "brass-bowls": D.urli,
  "colour-powders": gulal,
  rangoli: D.rangoli,
  "pale-lamps": D.paleDiyas,
  sweets: D.sweets,
  "street-lamps": lamp,
  "pale-houses": paleHouse,
  stalls: stall,
  "rose-beds": F.roses,
  "salvia-beds": F.salvias,
  "dahlia-beds": F.dahlias,
  "tulip-beds": F.tulips,
  "mixed-beds": F.mixed,
  "gravel-paths": F.gravel,
  "white-roses": F.whiteRoses,
  "cream-tulips": F.creamTulips,
  cosmos: F.cosmos,
  "babys-breath": F.breath,
  beehives: F.beehive,
  birdbaths: F.birdbath,
  "rose-standards": F.standard,
  "garden-benches": F.bench,
  "blossom-trees": bigBlossom,
  gazebo: F.gazebo,
  cottages: V.houses,
  orchard: V.orchard,
  "vegetable-rows": V.kitchen,
  "village-lanes": V.lane,
  barns: V.barn,
  cobbles: V.cobbles,
  "hay-bales": V.hay,
  "village-green": V.square,
  "thatched-cottages": V.thatched,
  market: V.market,
  wells: V.well,
  "blossom-tree": bigBlossom,
  heather: L.heather,
  gorse: L.gorse,
  "granite-tors": L.tor,
  "slate-cottages": L.cottages,
  "tar-sheds": L.shed,
  crofts: L.croft,
  flagstones: L.flags,
  thrift: L.thrift,
  sheep: L.sheep,
  "lobster-pots": L.pots,
  "rowing-boats": L.boat,
  "washing-lines": L.washing,
  "whitewashed-stores": L.store,
  "rain-trees": B.trees,
  "great-tree": B.bigTree,
  "clipped-shrubs": B.shrubs,
  kiosks: B.kiosk,
  "lily-ponds": B.pond,
  hedges: B.hedgeRow,
  pergolas: B.pergola,
  "tiled-bungalows": B.bungalow,
  "pink-trees": B.pinkTree,
  "lilac-trees": B.lilacTree,
  "white-beds": B.whiteBed,
  "park-benches": B.bench,
  paving: B.open,
  "coconut-carts": B.coconutCart,
  "white-bungalows": B.whiteBungalow,
  bandstands: B.bandstand,
  "fuel-tanks": R.fuelTank,
  "solar-panels": R.solarPanels,
  huts: R.hut,
  "tanks-and-huts": R.tanksOrHut,
  hangars: R.hangar,
  "radar-dishes": R.dishes,
  "observatory-domes": R.domes,
  "launch-pad": R.open,
  "pipe-runs": R.pipes,
  "concrete-pads": R.concretePad,
};

/** A part id's drawing; throws for an id the vocabulary doesn't have (the sanitiser drops those). */
export function partDraw(id: string): Part {
  const draw = PART_DRAWS[id];
  if (!draw) throw new Error(`No part "${id}" in Generate's vocabulary`);
  return draw;
}

/** Ids in the vocabulary with no drawing, or drawings with no id (a test keeps this empty). */
export function unmatchedParts(): string[] {
  const ids = new Set(PARTS.map((p) => p.id));
  return [
    ...PARTS.filter((p) => !PART_DRAWS[p.id]).map((p) => p.id),
    ...Object.keys(PART_DRAWS).filter((id) => !ids.has(id)),
  ];
}

export const EYE_DRAWS: Record<EyeId, (k: Kit, eye: EyeSlot) => void> = {
  "pepperoni-heap": P.eyeFood,
  "tomato-basil": tomatoBasilEye,
  "berry-heap": C.eyeFood,
  "tea-tray": T.eyeTray,
  "haveli-court": haveliCourt,
  "yew-room": F.gardenRoom,
  "stone-yard": V.gardenEye,
  "granite-yard": L.yardEye,
  "hedge-pond": B.eyeOf,
  "blast-pit": R.eyeOf,
  "parterre-yew": parterreEye,
  "ashoka-ring": ashokaEye,
};

export const CENTRE_DRAWS: Record<
  CentreId,
  (k: Kit, slot: CentreSlot) => void
> = {
  lighthouse: L.lighthouseCentre,
  windmill: V.millCentre,
  glasshouse: B.parkCentre,
  rocket: R.launchPad,
};

// ---------------------------------------------------------------- surroundings

/** What a surroundings' drawing is told about the ground it stands round. */
export interface SurroundOn {
  /** Dresses a town for a festival */
  festive: boolean;
  /** The ground's theme: its rim and its hill */
  theme: IslandTheme;
}

/**
 * Every surroundings id's drawing (world-vocab.ts SURROUNDS), with the kit
 * as its home ground's pieces see it (guestKit): the live scenes' own.
 */
export const SURROUND_DRAWS: Record<
  SurroundId,
  (k: Kit, on: SurroundOn) => void
> = {
  // The rooms round food are drawn with the food (world-food.ts FOOD_ROOMS)
  kitchen: () => undefined,
  "party-room": () => undefined,
  "tea-stall": () => undefined,
  picnic: () => undefined,
  "wedding-table": () => undefined,
  "old-town": (k, on) => {
    townSetting(k, {
      rim: on.theme.rim,
      windows: [0.6, 1.4, 2.2],
      lights: [0.9, 1.4, 2.2],
      festival: on.festive,
      reach: TOWN_REACH,
    });
    if (on.festive) D.fireworks(k);
  },
  "walled-country": (k, on) => flowersGarden.props(k, on.theme),
  valley: (k, on) => valley.props(k, on.theme),
  "open-sea": (k) => sea.props(k),
  "city-blocks": (k, on) => bengaluruCity(k, { rim: on.theme.rim }),
  "launch-coast": (k, on) => rocketSite(k, { rim: on.theme.rim }),
};

// ---------------------------------------------------------------- borrowed parts

const guests = new WeakMap<Kit, Map<string, Kit>>();

/**
 * The kit as a piece from `home` sees it on another ground: the same kit,
 * every paint key prefixed `home:` (its own colours, which the generated
 * palettes carry). `home` is a ground, or a room of Generate's own with
 * keys of its own (world-food.ts ROOM_KEYS). One per kit and ground, so a piece that keeps something
 * per kit finds it again.
 */
export function guestKit(k: Kit, home: string): Kit {
  let byHome = guests.get(k);
  if (!byHome) {
    byHome = new Map();
    guests.set(k, byHome);
  }
  let guest = byHome.get(home);
  if (!guest) {
    const p: Kit["p"] = (key, options) => k.p(`${home}:${key}`, options);
    guest = new Proxy(k, {
      get: (target, prop, receiver) =>
        prop === "p" ? p : Reflect.get(target, prop, receiver),
    });
    byHome.set(home, guest);
  }
  return guest;
}
