import type { SafetyLevel } from "../catalog";
import {
  buildIsland,
  type EyeSlot,
  ISLAND_PALETTE,
  type IslandPalette,
  type IslandTheme,
  islandScene,
  type Kit,
  type Part,
  type Slot,
  type SlotTable,
  type ZoneTable,
} from "../scenes/island-kit";
import type { SceneDefinition } from "../scenes/types";
import type { SceneSpec } from "./spec";
import {
  FOOD_BODIES,
  FOOD_ROOMS,
  isFood,
  ROOM_KEYS,
  SHAPE_BODIES,
} from "./world-food";
import { OWN_KEYS, OWN_LOOKS } from "./world-own";
import {
  CENTRE_DRAWS,
  EYE_DRAWS,
  GROUND_DRAWS,
  type GroundDraw,
  guestKit,
  partDraw,
  SURROUND_DRAWS,
} from "./world-parts";
import { PLAN_DRAWS } from "./world-plans";
import {
  EYES,
  type EyeId,
  GROUNDS,
  type GroundId,
  partVocab,
  type Size,
  SURROUNDS,
  type SurroundId,
} from "./world-vocab";

// A generated scene drawn as a QR Sekai scene (./kit-adapter.ts points here):
// its spec (./spec.ts) turned into the island kit's `IslandSpec` on its
// ground, built by `buildIsland` exactly as the live scenes are. The ground
// brings the live scene's island, eye surroundings, timing and alignment
// pieces, quiet zone and rim; the spec chooses which of the vocabulary's
// parts fill the rectangles and how often, the eye, the landmark in the
// middle, what stands round it (its surroundings: the live scene's own or
// another's of its kind), a shape of Generate's own (a round cake, a tart),
// a plan of Generate's own (a garden's parterre, a park round a lake: its
// walk and edge), a town's festival dressing and the palettes. Surroundings,
// shapes and plans are data (world-vocab.ts SURROUNDS, SHAPES, PLANS) with
// their drawings (world-parts.ts, world-food.ts, world-plans.ts): a new one
// is an entry, not a branch here.
//
// The safety ladder (the scan check climbs it when a picture scores under
// the bar, ./scan-check.ts):
// - 0: as the spec says;
// - 1: every light rectangle the ground's flattest light part;
// - 2: and every dark rectangle the live scene's own most-used dark part;
// - 3: and the ground's own eye, no landmark, no borrowed parts, no
//   festival dressing, its own plan: the live scene's island, as plain as
//   it gets.
//
// The eyes (owner rules: clear and plain, no landmark on an eye). With a
// landmark in the middle the eyes stay low, as the live scenes with one do.
// Without one an eye must still read: tall parts near it give way to the
// ground's low ones, and the eye's core stands `EYE_RISE` over what's near
// on the code (the kit's eye check measures it).

/** Modules from an eye's separator within which tall parts give way, with no landmark. */
export const NEAR_EYE = 4;

/**
 * How far an eye's core stands over what's near it on the code, with no
 * landmark, where it's less than the kit's 2.5 over everything near (the
 * yew rooms' topiaries clear that). The food grounds keep their live
 * scene's (a heap a little higher than the rest); the headland's walled
 * yards stand 0.5 or more over its heather and tors, its tall parts kept
 * off (measured on both links, tests/scene/generated-world.test.ts).
 */
export const EYE_RISE: Partial<Record<GroundId, number>> = {
  dish: 0.6,
  cake: 0.6,
  tray: 0.6,
  headland: 0.4,
};

/** How far a rectangle is from the nearest eye's separator, in modules (0 when touching). */
function eyeGap(k: Kit, s: Slot) {
  let gap = Number.POSITIVE_INFINITY;
  for (const e of k.eyes) {
    const ex0 = e.x0 - 1;
    const ex1 = e.x0 + 8;
    const ez0 = e.z0 - 1;
    const ez1 = e.z0 + 8;
    gap = Math.min(
      gap,
      Math.max(ex0 - s.x1, s.x0 - ex1, ez0 - s.z1, s.z0 - ez1, 0),
    );
  }
  return gap;
}

const row = (list: readonly (readonly [Part, number])[]): ZoneTable => ({
  back: list,
  middle: list,
  front: list,
});

/** A part as drawn on `ground`: its own code, borrowed parts in their own ground's colours. */
function onGround(id: string, ground: GroundId): Part {
  const vocab = partVocab(id);
  const draw = partDraw(id);
  if (!vocab || vocab.home === ground) return draw;
  const home = vocab.home;
  return (k, s) => draw(guestKit(k, home), s);
}

/** One side's slot table: the spec's parts by size, the live scene's own where none fits. */
function tableOf(
  spec: SceneSpec,
  side: "dark" | "light",
  plain: readonly Part[],
  guard: ((part: Part, side: "dark" | "light") => Part) | null,
): SlotTable {
  const bySize = (size: Size) => {
    const list: [Part, number][] = [];
    for (const entry of spec[side]) {
      const vocab = partVocab(entry.part);
      if (!vocab?.sizes.includes(size)) continue;
      const drawn = onGround(entry.part, spec.ground);
      list.push([
        guard && vocab.tall ? guard(drawn, side) : drawn,
        entry.weight,
      ]);
    }
    const fallback = plain[size - 1] as Part;
    const plainEntry: [Part, number] = [
      guard ? guard(fallback, side) : fallback,
      1,
    ];
    if (list.length === 0) return row([plainEntry]);
    // A part with many triangles fills at most its share (PartVocab
    // maxShare) of these rectangles; the rest goes to the spec's other
    // parts, or to the live scene's own plain part when there are none.
    const shares = spec[side]
      .filter((entry) => partVocab(entry.part)?.sizes.includes(size))
      .map((entry) => partVocab(entry.part)?.maxShare);
    let rest = list.reduce(
      (sum, [, weight], i) => (shares[i] === undefined ? sum + weight : sum),
      0,
    );
    if (rest === 0) {
      list.push(plainEntry);
      rest = 1;
    }
    for (const [i, share] of shares.entries()) {
      const entry = list[i] as [Part, number];
      if (share !== undefined) {
        entry[1] = Math.min(entry[1], (share / (1 - share)) * rest);
      }
    }
    return row(list);
  };
  return { 1: bySize(1), 2: bySize(2), 3: bySize(3), 4: bySize(4) };
}

/** One part a size (the ladder's plain tables), kept low near the eyes when `guard` says. */
function plainTable(
  parts: readonly Part[],
  side: "dark" | "light",
  guard: ((part: Part, side: "dark" | "light") => Part) | null,
): SlotTable {
  const at = (i: number) => {
    const part = parts[i] as Part;
    return row([[guard ? guard(part, side) : part, 1]]);
  };
  return { 1: at(0), 2: at(1), 3: at(2), 4: at(3) };
}

/** Every key of `palette` prefixed `home:`. */
function prefixed(home: string, palette: IslandPalette): IslandPalette {
  const out: IslandPalette = {};
  for (const [key, value] of Object.entries(palette)) {
    out[`${home}:${key}`] = value;
  }
  return out;
}

/** The grounds whose parts, eye or surroundings the scene borrows, at a safety level. */
function guestsOf(
  spec: SceneSpec,
  safety: SafetyLevel,
  eyeId: EyeId,
  surround: SurroundId,
): GroundId[] {
  const homes = new Set<GroundId>();
  const sides: ("dark" | "light")[] = [];
  if (safety < 2) sides.push("dark");
  if (safety < 1) sides.push("light");
  for (const side of sides) {
    for (const entry of spec[side]) {
      const home = partVocab(entry.part)?.home;
      if (home && home !== spec.ground) homes.add(home);
    }
  }
  const eyeHome = EYES[eyeId].home;
  if (eyeHome !== spec.ground) homes.add(eyeHome);
  const surroundHome = SURROUNDS[surround].home;
  if (surroundHome !== spec.ground) homes.add(surroundHome);
  return [...homes];
}

/** The ground's backdrops, with the borrowed grounds' own (a borrowed room's walls follow the backdrop too). */
function backdropsOf(
  draw: GroundDraw,
  guests: readonly GroundId[],
): IslandTheme["backdrops"] {
  const own = draw.theme.backdrops;
  const out: NonNullable<IslandTheme["backdrops"]> = { ...own };
  let any = own !== undefined;
  for (const home of guests) {
    const theirs = GROUND_DRAWS[home].theme.backdrops;
    if (!theirs) continue;
    any = true;
    for (const [id, palette] of Object.entries(theirs)) {
      const key = id as keyof typeof out;
      out[key] = {
        ...out[key],
        ...prefixed(home, palette as IslandPalette),
      };
    }
  }
  return any ? out : undefined;
}

/** The generated palettes `p0`… : the ground's looks, with the borrowed parts' own colours. */
function palettesOf(
  spec: SceneSpec,
  draw: GroundDraw,
  guests: readonly GroundId[],
  surround: SurroundId,
): IslandTheme["palettes"] {
  const theme = draw.theme;
  // Generate's own parts' keys (world-own.ts) with the ground's base
  const base = {
    ...(theme.palettes[theme.base] as IslandPalette),
    ...OWN_KEYS[spec.ground],
  };
  let borrowed: IslandPalette = {};
  for (const home of guests) {
    const own = GROUND_DRAWS[home].theme;
    borrowed = {
      ...borrowed,
      ...prefixed(home, {
        ...ISLAND_PALETTE,
        ...(own.palettes[own.base] as IslandPalette),
        ...OWN_KEYS[home],
      }),
    };
  }
  // A room of Generate's own paints with keys of its own (world-food.ts)
  const room = ROOM_KEYS[surround];
  if (room) {
    borrowed = {
      ...borrowed,
      ...prefixed(surround, { ...ISLAND_PALETTE, ...room }),
    };
  }
  const palettes: IslandTheme["palettes"] = {};
  for (const [index, palette] of spec.palettes.entries()) {
    palettes[`p${index}`] = {
      ...base,
      ...((theme.palettes[palette.look] ??
        OWN_LOOKS[spec.ground]?.[palette.look]) as IslandPalette),
      ...borrowed,
    };
  }
  return palettes;
}

/** A spec at a safety level as a scene on its ground (the id is set by ./adapter.ts). */
export function worldScene(
  spec: SceneSpec,
  safety: SafetyLevel,
): SceneDefinition {
  const ground = GROUNDS[spec.ground];
  const draw = GROUND_DRAWS[spec.ground];
  const plainest = safety >= 3;
  // The plainest keeps a landmark only where the ground needs one (the launch site's rocket)
  const centreId = plainest ? (ground.needs ?? null) : spec.centre;
  const eyeId = plainest
    ? centreId === null
      ? (ground.eyeAlone ?? ground.eye)
      : ground.eye
    : spec.eye;
  const festive = !plainest && spec.festive;
  // A plan of Generate's own lays out the walk and the edge (the plainest keeps the live scene's)
  const plan = !plainest && spec.plan ? PLAN_DRAWS[spec.plan] : undefined;
  const surroundId = spec.surround ?? ground.surround;
  const surround = SURROUNDS[surroundId];
  const food = isFood(spec.ground) ? spec.ground : null;
  // A shape of Generate's own, or the live scene's body
  const body = food
    ? spec.shape
      ? SHAPE_BODIES[spec.shape]
      : FOOD_BODIES[food]
    : null;
  const guests = guestsOf(spec, safety, eyeId, surroundId);

  // Without a landmark, tall parts give way near the eyes
  const guard =
    centreId === null && ground.kind === "place"
      ? (part: Part, side: "dark" | "light"): Part => {
          const low = side === "dark" ? draw.lowDark : draw.lowLight;
          return (k, s) => (eyeGap(k, s) < NEAR_EYE ? low(k, s) : part(k, s));
        }
      : null;

  const dark =
    safety >= 2
      ? plainTable(draw.plainDark, "dark", guard)
      : tableOf(spec, "dark", draw.plainDark, guard);
  const light =
    safety >= 1
      ? plainTable(draw.calmLight, "light", guard)
      : tableOf(spec, "light", draw.plainLight, guard);

  const backdrops = backdropsOf(draw, guests);
  const theme: IslandTheme = {
    ...draw.theme,
    base: "p0",
    palettes: palettesOf(spec, draw, guests, surroundId),
    ...body?.theme,
    setting: surround.setting,
    ...(backdrops ? { backdrops } : {}),
    ...(centreId === null && EYE_RISE[spec.ground] !== undefined
      ? { eyeRise: EYE_RISE[spec.ground] }
      : {}),
  };
  const eyeHome = EYES[eyeId].home;
  const drawEye = EYE_DRAWS[eyeId];
  const eye =
    eyeHome === spec.ground
      ? drawEye
      : (k: Kit, slot: EyeSlot) => drawEye(guestKit(k, eyeHome), slot);

  const scene = islandScene(
    "generated",
    (context) =>
      buildIsland(context, {
        theme,
        dark,
        light,
        eye,
        ...(centreId === null ? {} : { centre: CENTRE_DRAWS[centreId] }),
        ...draw.hooks,
        ...plan?.hooks,
        props:
          food && body
            ? (k) => {
                body.body(k, spec);
                FOOD_ROOMS[surroundId]?.(k, food, body.stand(k));
              }
            : surroundId === ground.surround
              ? (k) => draw.props(k, festive)
              : (k) => {
                  draw.body?.(k);
                  SURROUND_DRAWS[surroundId](
                    surround.home === spec.ground
                      ? k
                      : guestKit(k, surround.home),
                    { festive, theme: draw.theme },
                  );
                },
      }),
    2.2,
    surround.setting,
  );
  return draw.view && scene.island
    ? { ...scene, island: { ...scene.island, view: draw.view } }
    : scene;
}
