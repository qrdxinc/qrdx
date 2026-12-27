// Shared by the generated scenes' picture tests (generated-adapter,
// generated-fuzz, generated-picture): a spec for every form, and the code
// from straight above read module by module.
import {
  type SceneSpec,
  SPEC_FORMS,
  type SpecForm,
} from "@/components/scene/generated/spec";
import type { TopViewPixels } from "@/components/scene/generated/top-raster";

type Thing = SceneSpec["things"][number];
export const thing = (patch: Partial<Thing> & Pick<Thing, "thing">): Thing => ({
  on: "dark",
  where: "inside",
  zone: null,
  kind: "counted",
  amount: 0.3,
  span: 1,
  rise: 0,
  colour: 0,
  ...patch,
});

const PALETTES: SceneSpec["palettes"] = [
  {
    name: "Leaf",
    family: ["#1e6e3c", "#2c844a", "#4a9a3a"],
    accents: ["#c8202e", "#e0a020"],
    pale: ["#fff0c8"],
    eye: "#1d5c2c",
  },
  {
    name: "Berry",
    family: ["#5a142a", "#a8183a", "#e0587a"],
    accents: ["#c81c30", "#3a3a7a"],
    pale: ["#fff4f6"],
    eye: "#1f3a24",
  },
  {
    name: "Ember",
    family: ["#8a3a08", "#c25a10", "#e08a18"],
    accents: ["#ffe8a0", "#2858c0"],
    pale: ["#fff4d0"],
    eye: "#6a2a08",
  },
];

/** A spec drawing `form` with a little of everything: tones, a zone, two shapes, things, an eye piece, a topper and air. */
export function formSpec(form: SpecForm): SceneSpec {
  return {
    version: 1,
    name: `Test ${form}`,
    line: `A test scene drawn as a ${form}.`,
    subject: {
      form,
      reach: 0.72,
      height: 0.6,
      tiers: 3,
      lobes: form === "cluster" ? 5 : 0,
      trunk: form === "crown" ? 0.05 : 0,
      rim: form === "dish" ? 0.14 : 0,
      lift: 0.3,
      tone: "rings",
      wall: form === "dish" ? "crust" : form === "cluster" ? "bark" : "cream",
    },
    zones: [{ zone: "edge", t: 0.8, v: 0.7 }],
    shapes: [
      {
        shape: "heart",
        points: 5,
        size: 0.3,
        offset: [0.2, 0.1],
        onDark: 0,
        onLight: 0,
        raised: 0,
      },
      {
        shape: "star",
        points: 6,
        size: 0.25,
        offset: [-0.3, -0.2],
        onDark: 1,
        onLight: -1,
        raised: 0,
      },
    ],
    things: [
      thing({ thing: "ornament", kind: "accent", amount: 0.8 }),
      thing({ thing: "apple", zone: "body", amount: 0.3 }),
      thing({ thing: "flower", on: "light", where: "outside", amount: 0.2 }),
      thing({ thing: "strawberry", rise: 0.05, span: 2, amount: 0.1 }),
    ],
    eyePiece: "gift",
    topper: "star",
    motif: "leaf",
    ambience: form === "cone" ? "snow" : "petals",
    palettes: PALETTES,
    safety: 0,
  };
}

export const FORM_SPECS: readonly (readonly [string, SceneSpec])[] = [
  ...SPEC_FORMS.map((form) => [form, formSpec(form)] as const),
  // A savoury crust: the pizza's cheese and dollops
  [
    "pizza",
    {
      ...formSpec("dish"),
      things: [
        ...formSpec("dish").things.slice(0, 1),
        thing({ thing: "tomato", amount: 0.2 }),
        thing({ thing: "leaf", amount: 0.2 }),
      ],
    },
  ],
  // A cluster with clay walls is a patch of pumpkins
  [
    "pumpkins",
    {
      ...formSpec("cluster"),
      subject: { ...formSpec("cluster").subject, wall: "clay" },
    },
  ],
];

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
 * Modules that break the rule from straight above: a dark module lighter
 * than an accent may be (0.38, the kit's FLECK_MAX, with a hair for
 * rounding), or a light module darker than the cream floor's band.
 */
export function topViewBreaks(
  raster: TopViewPixels,
  dark: readonly (readonly boolean[])[],
): string[] {
  const breaks: string[] = [];
  for (let y = 0; y < raster.modules; y++) {
    for (let x = 0; x < raster.modules; x++) {
      const l = moduleLightness(raster, x, y);
      if (dark[y]?.[x] === true ? l > 0.4 : l < 0.85) {
        breaks.push(
          `(${x},${y}) ${dark[y]?.[x] ? "dark" : "light"} ${l.toFixed(3)}`,
        );
      }
    }
  }
  return breaks;
}
