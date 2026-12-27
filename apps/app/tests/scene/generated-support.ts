import type * as THREE from "three";
import { sanitizeSceneSpec } from "@/components/scene/generated/sanitize";
import type {
  SceneSpec,
  SceneSpecModelOutput,
} from "@/components/scene/generated/spec";
import type { TopViewPixels } from "@/components/scene/generated/top-raster";

// Generated scenes for the tests: eight hand-written specs (no AI), at
// least one for each kind a generated scene is held against (food twice: a
// margherita in the kitchen and a round tart on a picnic; two squares: a festival
// of lights and Holi by day; a garden, countryside, a coast with its
// landmark, a city park with its landmark), written as the model writes
// them and made strict by the sanitiser, so they test it too.

type Answer = Omit<SceneSpecModelOutput, "refused" | "refusal">;

const answer = (a: Answer): SceneSpecModelOutput => ({
  refused: false,
  refusal: null,
  ...a,
});

/** A model-style answer as a strict spec; throws when the sanitiser can't make one. */
export function strict(a: SceneSpecModelOutput): SceneSpec {
  const spec = sanitizeSceneSpec(a);
  if (!spec) throw new Error(`not a spec: ${a.name}`);
  return spec;
}

export const HAND_ANSWERS: readonly (readonly [
  string,
  SceneSpecModelOutput,
])[] = [
  [
    "margherita",
    answer({
      name: "Margherita",
      line: "A margherita from above: tomato and basil on melted mozzarella.",
      ground: "dish",
      surround: "kitchen",
      shape: null,
      plan: null,
      lighting: null,
      dark: [
        { part: "tomato-slices", weight: 3 },
        { part: "basil-leaves", weight: 3 },
        { part: "black-olives", weight: 1 },
      ],
      light: [
        { part: "melted-cheese", weight: 4 },
        { part: "mozzarella", weight: 3 },
        { part: "olive-oil", weight: 1 },
      ],
      eye: "tomato-basil",
      centre: null,
      festive: false,
      palettes: [
        { name: "Basil", look: "basil" },
        { name: "Tomato", look: "tomato" },
      ],
    }),
  ],
  [
    "berry-tart",
    answer({
      name: "Berry tart",
      line: "A berry tart on a picnic: blueberries, blackberries and cherries on cream.",
      ground: "cake",
      surround: "picnic",
      shape: "tart",
      plan: null,
      lighting: null,
      dark: [
        { part: "blueberries", weight: 3 },
        { part: "blackberries", weight: 2 },
        { part: "mixed-fruit", weight: 2 },
        { part: "cherries", weight: 1 },
      ],
      light: [
        { part: "buttercream", weight: 4 },
        { part: "cream-rosettes", weight: 1 },
        { part: "sugar-pearls", weight: 1 },
      ],
      eye: "berry-heap",
      centre: null,
      festive: false,
      palettes: [
        { name: "Berry", look: "berry" },
        { name: "Pistachio", look: "pistachio" },
      ],
    }),
  ],
  [
    "lamp-square",
    answer({
      name: "Festival of lights",
      line: "A town square lit with clay lamps, rangoli and flower bowls.",
      ground: "square",
      surround: "old-town",
      shape: null,
      plan: null,
      lighting: null,
      dark: [
        { part: "clay-lamps", weight: 4 },
        { part: "brass-bowls", weight: 2 },
        { part: "tulip-beds", weight: 1 },
        { part: "neem-trees", weight: 1 },
      ],
      light: [
        { part: "rangoli", weight: 4 },
        { part: "sweets", weight: 1 },
        { part: "market", weight: 1 },
      ],
      eye: "haveli-court",
      centre: null,
      festive: true,
      palettes: [
        { name: "Marigold", look: "marigold" },
        { name: "Kumkum", look: "kumkum" },
      ],
    }),
  ],
  [
    "holi-square",
    answer({
      name: "Holi in the square",
      line: "A town square at Holi: heaps of colour powder, rangoli and sweets.",
      ground: "square",
      surround: "old-town",
      shape: null,
      plan: null,
      lighting: null,
      dark: [
        { part: "colour-powders", weight: 4 },
        { part: "neem-trees", weight: 1 },
        { part: "town-houses", weight: 1 },
      ],
      light: [
        { part: "rangoli", weight: 3 },
        { part: "pale-houses", weight: 2 },
        { part: "sweets", weight: 1 },
      ],
      eye: "haveli-court",
      centre: null,
      festive: false,
      palettes: [
        { name: "Holi", look: "holi" },
        { name: "Peacock", look: "peacock" },
      ],
    }),
  ],
  [
    "cottage-garden",
    answer({
      name: "Cottage garden",
      line: "Rose and tulip beds round gravel paths, beehives and a few sheep.",
      ground: "garden",
      surround: "walled-country",
      shape: null,
      plan: null,
      lighting: null,
      dark: [
        { part: "rose-beds", weight: 3 },
        { part: "tulip-beds", weight: 2 },
        { part: "lily-ponds", weight: 1 },
        { part: "orchard", weight: 1 },
      ],
      light: [
        { part: "gravel-paths", weight: 3 },
        { part: "white-roses", weight: 2 },
        { part: "sheep", weight: 1 },
        { part: "beehives", weight: 1 },
      ],
      eye: "yew-room",
      centre: null,
      festive: false,
      palettes: [
        { name: "Sunset", look: "sunset" },
        { name: "Rose", look: "rose" },
      ],
    }),
  ],
  [
    "harbour-light",
    answer({
      name: "Harbour light",
      line: "A granite headland of crofts and boats, its lighthouse in the middle.",
      ground: "headland",
      surround: "open-sea",
      shape: null,
      plan: null,
      lighting: null,
      dark: [
        { part: "heather", weight: 2 },
        { part: "granite-tors", weight: 2 },
        { part: "slate-cottages", weight: 2 },
        { part: "crofts", weight: 1 },
      ],
      light: [
        { part: "flagstones", weight: 2 },
        { part: "thrift", weight: 2 },
        { part: "rowing-boats", weight: 1 },
        { part: "lobster-pots", weight: 1 },
        { part: "hay-bales", weight: 1 },
      ],
      eye: "granite-yard",
      centre: "lighthouse",
      festive: false,
      palettes: [
        { name: "Teal", look: "teal" },
        { name: "Classic", look: "classic" },
      ],
    }),
  ],
  [
    "sheep-valley",
    answer({
      name: "Sheep valley",
      line: "A hill village of cottages and orchards, sheep grazing the lanes.",
      ground: "terraces",
      surround: "valley",
      shape: null,
      plan: null,
      lighting: null,
      dark: [
        { part: "cottages", weight: 2 },
        { part: "orchard", weight: 2 },
        { part: "heather", weight: 1 },
        { part: "village-lanes", weight: 1 },
      ],
      light: [
        { part: "cobbles", weight: 3 },
        { part: "sheep", weight: 2 },
        { part: "hay-bales", weight: 1 },
        { part: "market", weight: 1 },
      ],
      eye: "yew-room",
      centre: null,
      festive: false,
      palettes: [
        { name: "Terracotta", look: "terracotta" },
        { name: "Village", look: "mixed" },
        { name: "Slate", look: "slate" },
      ],
    }),
  ],
  [
    "city-park",
    answer({
      name: "Park in bloom",
      line: "A city park of rain trees and lily ponds round its glasshouse.",
      ground: "park",
      surround: "city-blocks",
      shape: null,
      plan: null,
      lighting: null,
      dark: [
        { part: "rain-trees", weight: 3 },
        { part: "lily-ponds", weight: 2 },
        { part: "rose-beds", weight: 1 },
        { part: "hedges", weight: 1 },
      ],
      light: [
        { part: "pink-trees", weight: 2 },
        { part: "white-beds", weight: 2 },
        { part: "park-benches", weight: 2 },
        { part: "paving", weight: 1 },
      ],
      eye: "hedge-pond",
      centre: "glasshouse",
      festive: false,
      palettes: [
        { name: "Gulmohar", look: "gulmohar" },
        { name: "Jacaranda", look: "jacaranda" },
      ],
    }),
  ],
];

/** The hand-written specs, strict. */
export const HAND_SPECS: readonly (readonly [string, SceneSpec])[] =
  HAND_ANSWERS.map(([id, a]) => [id, strict(a)] as const);

/** sRGB lightness (0–1) of the middle pixel of module (`x`, `y`) in a top raster. */
export function moduleLightness(raster: TopViewPixels, x: number, y: number) {
  const across = raster.modules + raster.quiet * 2;
  const px = Math.floor(((raster.quiet + x + 0.5) / across) * raster.width);
  const py = Math.floor(((raster.quiet + y + 0.5) / across) * raster.height);
  const i = (py * raster.width + px) * 4;
  const d = raster.data;
  return (
    (0.299 * (d[i] as number) +
      0.587 * (d[i + 1] as number) +
      0.114 * (d[i + 2] as number)) /
    255
  );
}

/**
 * Vertex colours the island kit drew from a key no palette has: its
 * fallback magenta, scaled (red and blue equal, no green).
 */
export function missingColours(group: THREE.Object3D): number {
  let count = 0;
  group.traverse((object) => {
    const mesh = object as THREE.Mesh;
    const lists = [
      mesh.geometry?.getAttribute?.("color"),
      (mesh as unknown as THREE.InstancedMesh).instanceColor ?? undefined,
    ];
    for (const attribute of lists) {
      if (!attribute) continue;
      const { array, itemSize } = attribute as THREE.BufferAttribute;
      for (let i = 0; i + 2 < array.length; i += itemSize) {
        const r = array[i] as number;
        const g = array[i + 1] as number;
        const b = array[i + 2] as number;
        if (g === 0 && r > 0 && r === b) count += 1;
      }
    }
  });
  return count;
}
