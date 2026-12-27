import * as THREE from "three";
import type { SafetyLevel } from "../catalog";
import { createRandom } from "../random";
import {
  accentMarks,
  blossomAtlas,
  Foliage,
  fallenLeaves,
  foliageMaterial,
  grassFlowers,
  grassHedge,
  leafCardAtlas,
  type MarkKind,
  type Module,
  type ModuleGrid,
  paleMarks,
  smoothStep,
  type TurnCurves,
} from "../scenes/organic-kit";
import {
  fold,
  type LookKit,
  type PlantParts,
  type PlantPlan,
  type PlantShared,
  plantScene,
  turnGrass,
  turnSets,
} from "../scenes/organic-plants-kit";
import {
  foldBody,
  type Pieces,
  type PlacedSet,
} from "../scenes/organic-solids";
import type { SceneDefinition } from "../scenes/types";
import type { GeneratedSceneAdapter } from "./kit-adapter";
import { type FormPlan, formPlan } from "./organic-forms";
import {
  faceTone,
  type GeneratedLook,
  inZone,
  lifted,
  lookOf,
  placeShapes,
  plainTile,
  type TonePlan,
} from "./organic-look";
import {
  eyePieces,
  type PieceKit,
  STEMMED_THINGS,
  THING_DRAW,
  type ThingPlace,
  thingSets,
  topperMesh,
} from "./organic-pieces";
import type { SceneSpec, SpecMotif } from "./spec";

// A generated scene's spec drawn in the organic look: the kit's stone slab
// and paving, the code's tones from above, and at an angle the spec's form
// drawn the way the built-in scene of its kind is (./organic-forms.ts),
// its things, eye pieces and topper (./organic-pieces.ts), grass and small
// flowers round it, and its air with motion on. It is a plant scene
// (organic-plants-kit.ts `plantScene`), so it turns, recolours in place and
// frames itself exactly as the built-in organic scenes do: one frame, its
// own light and air, the soft blur-and-spin turn, and nothing in the air or
// swaying with reduced motion.
//
// The safety ladder (kit-adapter.ts): 0 as the spec says; 1 reach × 0.85
// (the shapes are in shares of reach, so they shrink with it); 2 also no
// shapes on light modules, accents halved, lift 0; 3 also no shapes,
// accents, accent things, zones or tone pattern, no topper, and one tone
// for every dark module: heights only. Counted things and the eye piece
// stay at every level: they come down onto their modules and take their
// tiles' tones, so the code from above is the same with or without them.

/** The spec as a safety level draws it. */
export function ladderSpec(spec: SceneSpec, level: SafetyLevel): SceneSpec {
  if (level === 0) return spec;
  const subject = {
    ...spec.subject,
    reach: spec.subject.reach * 0.85,
    ...(level >= 2 ? { lift: 0 } : {}),
    ...(level === 3 ? { tone: "even" as const } : {}),
  };
  if (level === 1) return { ...spec, subject };
  if (level === 2) {
    return {
      ...spec,
      subject,
      shapes: spec.shapes
        .filter((shape) => shape.onDark >= 0)
        .map((shape) => ({ ...shape, onLight: -1 })),
      things: spec.things.map((thing) =>
        thing.kind === "accent"
          ? { ...thing, amount: thing.amount / 2 }
          : thing,
      ),
    };
  }
  return {
    ...spec,
    subject,
    shapes: [],
    things: spec.things.filter((thing) => thing.kind === "counted"),
    topper: "none",
    zones: [],
  };
}

/** How readily a dark module of the subject takes an accent mark, by level (none at 3). */
const MARK_SHARE: Record<SafetyLevel, number> = {
  0: 0.5,
  1: 0.5,
  2: 0.25,
  3: 0,
};

const MARK_KIND: Record<SpecMotif, MarkKind> = {
  dot: "dot",
  leaf: "leaf",
  petal: "blossom",
};

/** A span of two draws a thing this much wider. */
const WIDE = 1.6;

/**
 * A thing's stalk, in modules: a counted flower or leaf's rise, on any form
 * but a dish or a cake (`stems`). Fruit, sweets, mushrooms and accents sit
 * where they are.
 */
export function stalkOf(
  thing: Pick<SceneSpec["things"][number], "kind" | "rise" | "thing">,
  stems: boolean,
  size: number,
): number {
  return stems && thing.kind === "counted" && STEMMED_THINGS.has(thing.thing)
    ? thing.rise * size
    : 0;
}

/**
 * Where the spec's things stand: each on its own dark module (on light,
 * over a light module and belonging to the nearest dark one), spaced by
 * its width, never in a finder eye; on the subject's surface inside it, on
 * the floor outside. One stream, so every palette lays them alike.
 */
function layoutThings({
  canopy,
  form,
  grid,
  rand,
  size,
  big,
  stems,
  things,
}: {
  big: number;
  canopy: (cell: Module) => boolean;
  form: FormPlan;
  grid: ModuleGrid;
  rand: () => number;
  size: number;
  /** Flowers and leaves may stand on stalks (not on a dish or a cake) */
  stems: boolean;
  things: SceneSpec["things"];
}): ThingPlace[] {
  const places: ThingPlace[] = [];
  // The form's own pieces (a crust's dollops) keep their modules
  const taken = new Set<number>(form.reserved?.map((cell) => cell.index));
  const data = grid.darks.filter((cell) => !cell.eye).length;
  // Accents together stay within 5 % of the code's dark data modules
  let accentsLeft = Math.floor(data * 0.05);
  for (const thing of things) {
    const wide = thing.span === 2 ? WIDE : 1;
    const width = THING_DRAW[thing.thing].width * big * wide;
    const gap = Math.max(1, width * 0.85);
    const fits = (cell: Module) => {
      if (cell.eye) return false;
      const inside = canopy(cell);
      if (thing.where === "inside" && !inside) return false;
      if (thing.where === "outside" && inside) return false;
      return thing.zone === null || inZone(thing.zone, cell.r, form.R, inside);
    };
    const pool = (
      thing.on === "dark"
        ? grid.darks.filter((cell) => fits(cell) && !taken.has(cell.index))
        : grid.cells.filter((cell) => !cell.dark && fits(cell))
    )
      .map((cell) => ({ cell, order: rand() }))
      .sort((a, b) => a.order - b.order)
      .map((entry) => entry.cell);
    let want =
      thing.kind === "counted"
        ? Math.round(thing.amount * size * 0.9)
        : Math.round(thing.amount * data * 0.05);
    if (thing.amount > 0) want = Math.max(1, want);
    if (thing.kind === "accent") {
      want = Math.min(want, accentsLeft);
      accentsLeft -= want;
    }
    const mine: THREE.Vector3[] = [];
    for (const cell of pool) {
      if (mine.length >= want) break;
      const home =
        thing.on === "dark"
          ? cell
          : grid.nearestDark(
              cell.cx,
              cell.cz,
              1.3,
              (other) => !other.eye && !taken.has(other.index),
            );
      if (!home || taken.has(home.index)) continue;
      const x = cell.cx + (rand() - 0.5) * 0.3;
      const z = cell.cz + (rand() - 0.5) * 0.3;
      if (mine.some((p) => Math.hypot(p.x - x, p.z - z) < gap)) continue;
      const y = canopy(cell) ? form.surface(x, z) : form.floor;
      const at = new THREE.Vector3(x, y, z);
      mine.push(at);
      taken.add(home.index);
      const index = thing.colour;
      places.push({
        at,
        cell: home,
        colour: (look) =>
          thing.on === "dark"
            ? (look.accentList[index % look.accentList.length] as number)
            : (look.paleList[index % look.paleList.length] as number),
        stalk: stalkOf(thing, stems, size),
        thing: thing.thing,
        wide,
      });
    }
  }
  return places;
}

/** The plan a build's setup returns, and every look's card and piece sets for the checks. */
function setupScene(
  spec: SceneSpec,
  level: SafetyLevel,
  shared: PlantShared,
): { plan: PlantPlan<GeneratedLook>; sets: Map<string, PlacedSet[]> } {
  const { grid, grow, half, seed, side, size } = shared;
  const big = (size / 29) ** 0.8;
  const heightShare = (spec.subject.height - 0.06) / 0.54;
  const form = formPlan({
    big,
    grid,
    grow,
    half,
    heightScale: 0.6 + 0.4 * heightShare,
    heightShare,
    reachScale: spec.subject.reach / 0.72,
    seed,
    side,
    size,
    spec,
  });
  const canopy = (cell: Module) => !cell.eye && form.canopy(cell);
  const tones: TonePlan = {
    R: form.R,
    shapes: placeShapes(spec.shapes, form.R),
    tone: spec.subject.tone,
    zones: spec.zones,
  };
  const places = layoutThings({
    big,
    canopy,
    form,
    grid,
    rand: createRandom(seed + 3),
    size,
    stems: spec.subject.form !== "dish" && spec.subject.form !== "tiers",
    things: spec.things,
  });
  const eyes = grid.eyes.map(
    (eye) =>
      new THREE.Vector3(eye.x + 3.5 - half, form.floor, eye.y + 3.5 - half),
  );
  const toneSeed = seed % 97;
  const sets = new Map<string, PlacedSet[]>();
  const snow = spec.ambience === "snow";

  return {
    sets,
    plan: {
      canopy: form.canopy,
      margin: form.margin,
      shade: form.shade === null ? undefined : { reach: form.shade },
      tallest: form.tallest,
      // Level 3 is heights only: one tone on every dark module, eyes too
      // (organic-look.ts PLAIN_TILE says why that tone)
      tone: (
        look: GeneratedLook,
        cell: Module,
        onSubject: boolean,
        s: number,
        out: THREE.Color,
      ) =>
        level === 3
          ? plainTile(look.family[1], out)
          : faceTone(tones, look, cell, onSubject, s, out),
      make(look: GeneratedLook, kit: LookKit): PlantParts {
        const parts = new THREE.Group();
        const { random, state, tileOf } = kit;
        const subject = form.make(look, {
          random,
          state,
          tileOf,
          tones,
          toneSeed,
        });
        parts.add(subject.group);
        const pieceKit: PieceKit = {
          big,
          grid,
          grow,
          random,
          size,
          state,
          tileOf,
          toward: side.toward,
        };
        const things = thingSets(places, look, pieceKit);
        parts.add(things.group);
        const pieces = eyePieces(spec.eyePiece, eyes, look, pieceKit);
        parts.add(pieces.bodies);
        for (const set of [...pieces.foliage, ...pieces.pieces]) {
          parts.add(set.mesh);
        }

        // A topper on the tip, folding away with the subject
        let topper: THREE.Group | null = null;
        if (spec.topper !== "none" && form.topper) {
          topper = new THREE.Group();
          topper.add(
            topperMesh(
              spec.topper,
              spec.topper === "star"
                ? 0xff_d2_4a
                : lifted(look.accentList[0] as number, 0.56, 0.4, 0.85),
              grow,
              side.yaw,
            ),
          );
          topper.position.copy(form.topper);
          parts.add(topper);
        }

        // Grass and small flowers round the subject, never in an eye's middle
        const bare = (cell: Module) => canopy(cell) || cell.eyeCore;
        const tufts =
          form.grass && look.grass.length > 0
            ? grassHedge({
                blades: kit.blades,
                cells: grid.darks,
                colours: look.grass,
                // A lawn's height round a flower carpet, as the flower beds keep it
                grow: grow * (spec.subject.form === "field" ? 0.55 : 1),
                rand: random,
                skip: bare,
              })
            : null;
        if (tufts) parts.add(tufts);
        const blooms =
          form.grass && !snow
            ? grassFlowers({
                cells: grid.darks,
                colours: [
                  0xff_ff_ff,
                  lifted(look.paleList[0] as number, 0.86, 0.3, 0.8),
                  0xff_e0_6a,
                ],
                grow,
                rand: random,
                skip: (cell) => canopy(cell) || cell.eye,
                tileOf,
              })
            : [];
        const extra: Foliage[] = [];
        if (blooms.length > 0) {
          const material = foliageMaterial(blossomAtlas(), state, "card", 0.5);
          const set = new Foliage(
            blooms,
            material.material,
            material.depth,
            random,
          );
          parts.add(set.mesh);
          extra.push(set);
        }

        // Leaves or petals lying under a round tree in their season
        const lying =
          spec.subject.form === "crown" &&
          (spec.ambience === "leaves" || spec.ambience === "petals")
            ? fallenLeaves({
                atlas:
                  spec.ambience === "petals"
                    ? blossomAtlas()
                    : leafCardAtlas({
                        heart: "#c8c8c8",
                        shape: "oak",
                        tip: "#ffffff",
                        vein: "#f4f4f4",
                      }),
                colours:
                  spec.ambience === "petals"
                    ? (look.airColours?.petals ?? look.paleList)
                    : look.lit,
                count: Math.round(size * 1.8),
                rand: random,
                reach: form.R * 0.8,
                size: 1.5 * (size / 29) ** 0.85,
              })
            : null;
        if (lying) parts.add(lying.mesh);

        // A few accent marks on the subject's modules, the spec's motif
        const share = MARK_SHARE[level];
        const marks =
          share > 0
            ? accentMarks({
                colours: look.flecks,
                dark: shared.dark,
                grid,
                into: parts,
                kind: () => MARK_KIND[spec.motif],
                rand: random,
                share,
                where: canopy,
              })
            : null;
        const pale = new THREE.Color(look.pale).lerp(
          new THREE.Color(look.stone[0]),
          0.35,
        );

        const foliage = [
          ...subject.foliage,
          ...things.foliage,
          ...pieces.foliage,
          ...extra,
        ];
        const solids: Pieces[] = [
          ...subject.pieces,
          ...things.pieces,
          ...pieces.pieces,
        ];
        sets.set(kit.id, [...foliage, ...solids]);
        return {
          accents: marks?.placed.length ?? 0,
          foliage,
          group: parts,
          turn(curves: TurnCurves, t: number) {
            const { k } = curves;
            subject.turn(curves, t);
            turnSets(foliage, k, t);
            for (const set of solids) {
              set.mesh.visible = t < 0.995;
              set.turn(k);
            }
            foldBody(pieces.bodies, k);
            if (topper) fold(topper, k, 0.7);
            turnGrass(tufts, k);
            lying?.gone(smoothStep(0.25, 0.8, t));
            if (marks)
              paleMarks(marks.materials, pale, kit.base.stone.uStone.value);
          },
        };
      },
    },
  };
}

/** The organic kit's adapter: a generated scene's spec at a safety level, as a scene. */
export const organicAdapter: GeneratedSceneAdapter = (
  spec: SceneSpec,
  level: SafetyLevel,
): SceneDefinition => {
  const drawn = ladderSpec(spec, level);
  const looks: Record<string, GeneratedLook> = {};
  for (const [i, palette] of spec.palettes.entries()) {
    const look = lookOf(palette, drawn);
    // The plainest picture: the floor between the code takes the subject's family too
    looks[`p${i}`] = level === 3 ? { ...look, ground: look.canopy } : look;
  }
  let registry: Map<string, PlacedSet[]> | null = null;
  const scene = plantScene<GeneratedLook>({
    id: "generated",
    looks,
    setup(shared) {
      const made = setupScene(drawn, level, shared);
      registry = made.sets;
      return made.plan;
    },
  });
  return {
    ...scene,
    build(context) {
      const group = scene.build(context);
      const sets = registry as Map<string, PlacedSet[]> | null;
      const built = group.userData.lookFoliage as (id: string) => unknown;
      /** For checks: each palette's cards and pieces, built on demand */
      group.userData.pieceSets = (id: string): PlacedSet[] => {
        built(id);
        return sets?.get(id) ?? [];
      };
      return group;
    },
  };
};
