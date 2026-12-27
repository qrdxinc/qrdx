import type {
  MODEL_FORMS,
  SceneSpecModelOutput,
  SPEC_AMBIENCE,
  SPEC_EYE_PIECES,
  SPEC_MATERIALS,
  SPEC_MOTIFS,
  SPEC_SHAPES,
  SPEC_THINGS,
  SPEC_TONES,
  SPEC_TOPPERS,
  SPEC_ZONES,
} from "@/components/scene/generated/spec";

// What the model is told for Generate (lib/scenes/generate-model.ts): how a
// scene is drawn, every id it may pick with one line each (each one the
// organic kit draws, components/scene/generated/organic-adapter.ts), the
// content rules, and three short examples (a tree in its season, a tiered
// cake, a dish). Pure, so tests read it.

type Lines<T extends readonly string[]> = Record<T[number], string>;

const FORMS: Lines<typeof MODEL_FORMS> = {
  cone: "a fir tree of needle boughs in tiers, a star on its tip if you like (tiers 1 to 5 sets how many)",
  tiers:
    "a tiered cake on a white stand on a cloth, cream rosettes round each tier (tiers sets how many)",
  crown:
    "a broadleaf tree: a crown of large leaves on a trunk (trunk 0: a low round bush)",
  dish: "a pizza, a tart or a pie on a wooden board: a puffed baked crust, its top painted in the family's sauce with melted cheese in the first pale colour, soft dollops of that pale colour on it. Put the toppings on it as counted things inside it (tomatoes, leaves for basil, berries, strawberries, mushrooms). wall is always crust",
  field:
    "a low round carpet of small flowers lying close with a leaf edge, seen from above (a flower bed, a marigold bed, a carpet of petals or tulips); nothing in it stands tall",
  cluster:
    "a group of large round things on grass (lobes 3 to 8 sets how many): with wall bark or family, leafy bushes or clipped hedges; with wall clay, ribbed pumpkins with stalks and vine leaves (a pumpkin patch; one pumpkin is a patch of three, lobes 3), the family in the pumpkins' orange",
};

const SHAPES: Lines<typeof SPEC_SHAPES> = {
  disc: "a round patch",
  ring: "a hollow circle",
  star: "a star; points sets how many",
  petals: "a flower of rounded petals; points sets how many",
  leaf: "one pointed leaf",
  heart: "a heart",
  drop: "a water drop",
  diamond: "a four-sided diamond",
  cloud: "a soft cloud",
  wave: "a band of waves",
};

const ZONES: Lines<typeof SPEC_ZONES> = {
  centre: "the middle of the subject",
  body: "most of the subject",
  edge: "the outer part of the subject",
  rim: "the outermost ring of the subject (a dish's rim)",
  ground: "the floor around the subject",
};

const TONES: Lines<typeof SPEC_TONES> = {
  rings: "tones change in rings from the middle out",
  radial: "tones change around the middle, like slices",
  clumps: "tones gather in clumps",
  even: "tones stay even",
};

const MATERIALS: Lines<typeof SPEC_MATERIALS> = {
  family: "the palette's own family colours",
  bark: "brown bark or wood",
  stone: "grey stone",
  clay: "terracotta clay",
  cream: "pale cream (a white trunk, white icing drips)",
  brass: "warm brass",
  crust: "baked crust",
};

const THINGS: Lines<typeof SPEC_THINGS> = {
  ornament: "a shiny ornament",
  "light-dot": "a small glowing light",
  leaf: "a leaf",
  "wide-leaf": "a broad leaf lying flat (a lily pad)",
  flower: "a small flower",
  bloom: "a ruffled bloom like a marigold",
  petal: "a small blossom",
  apple: "an apple",
  tomato: "a tomato",
  berry: "a small round berry",
  strawberry: "a strawberry",
  rosette: "a piped rosette of cream",
  macaron: "a macaron",
  mushroom: "a mushroom",
  boat: "a folded paper boat",
};

const EYE_PIECES: Lines<typeof SPEC_EYE_PIECES> = {
  gift: "a wrapped gift box",
  wreath: "a wreath of fir needles round the eye",
  topiary: "a clipped round bush in a clay pot",
  "potted-cactus": "a cactus in a pot",
  cupcake: "a cupcake",
  "tea-cup": "a cup of tea",
  "clay-cup": "a clay cup of tea",
  bowl: "a bowl of something",
  pumpkin: "a pumpkin",
  stones: "a few river pebbles",
  bloom: "a heap of ruffled blooms",
  tomato: "a heap of tomatoes",
};

const MOTIFS: Lines<typeof SPEC_MOTIFS> = {
  dot: "small dots",
  leaf: "small leaves",
  petal: "small blossoms",
};

const TOPPERS: Lines<typeof SPEC_TOPPERS> = {
  none: "nothing on top",
  star: "a gold star",
  heart: "a heart",
  petals: "a flower",
  leaf: "a leaf",
  drop: "a drop",
};

const AMBIENCE: Lines<typeof SPEC_AMBIENCE> = {
  none: "nothing in the air",
  snow: "falling snow",
  petals: "drifting petals",
  leaves: "drifting leaves",
  rain: "light rain",
  fireflies: "fireflies",
};

const lines = (title: string, entries: Record<string, string>) =>
  [
    title,
    ...Object.entries(entries).map(([id, text]) => `- ${id}: ${text}`),
  ].join("\n");

/** Three short answers the model can copy the shape of (none is a real person's). */
export const SCENE_EXAMPLES: readonly {
  description: string;
  answer: SceneSpecModelOutput;
}[] = [
  {
    description: "a snowy fir tree with red baubles",
    answer: {
      refused: false,
      refusal: null,
      name: "Snowy Fir",
      line: "A deep green fir in falling snow, hung with red and gold ornaments and small lights, a gift in each corner.",
      subject: {
        form: "cone",
        reach: 0.7,
        height: 0.6,
        tiers: 3,
        lobes: 0,
        trunk: 0,
        rim: 0,
        lift: 0,
        tone: "rings",
        wall: "bark",
      },
      zones: [],
      shapes: [],
      things: [
        {
          thing: "ornament",
          on: "dark",
          where: "inside",
          zone: "body",
          kind: "accent",
          amount: 0.8,
          span: 1,
          rise: 0,
          colour: 0,
        },
        {
          thing: "light-dot",
          on: "dark",
          where: "inside",
          zone: null,
          kind: "accent",
          amount: 0.5,
          span: 1,
          rise: 0,
          colour: 1,
        },
      ],
      eyePiece: "gift",
      topper: "star",
      motif: "dot",
      ambience: "snow",
      palettes: [
        {
          name: "Pine",
          family: ["#0f3d2a", "#1b5a3c", "#2a7350"],
          accents: ["#d23a3a", "#f2c14e"],
          pale: ["#f4efe2"],
          eye: "#123826",
        },
        {
          name: "Frost",
          family: ["#13324a", "#1f4c6b", "#2d6688"],
          accents: ["#e8eef4", "#9fc3e0"],
          pale: ["#eef3f7"],
          eye: "#10283b",
        },
      ],
    },
  },
  {
    description: "a three tier strawberry birthday cake",
    answer: {
      refused: false,
      refusal: null,
      name: "Strawberry Cake",
      line: "A pink cake of three tiers on a white stand, strawberries heaped on top and macarons round it.",
      subject: {
        form: "tiers",
        reach: 0.7,
        height: 0.5,
        tiers: 3,
        lobes: 0,
        trunk: 0,
        rim: 0,
        lift: 0,
        tone: "even",
        wall: "cream",
      },
      zones: [],
      shapes: [],
      things: [
        {
          thing: "strawberry",
          on: "dark",
          where: "inside",
          zone: "centre",
          kind: "counted",
          amount: 0.25,
          span: 1,
          rise: 0,
          colour: 0,
        },
        {
          thing: "macaron",
          on: "dark",
          where: "outside",
          zone: null,
          kind: "counted",
          amount: 0.3,
          span: 1,
          rise: 0,
          colour: 1,
        },
      ],
      eyePiece: "cupcake",
      topper: "heart",
      motif: "dot",
      ambience: "none",
      palettes: [
        {
          name: "Berry",
          family: ["#5a142a", "#a8183a", "#e0587a"],
          accents: ["#c81c30", "#f4b8c4"],
          pale: ["#fff4f6"],
          eye: "#1f3a24",
        },
        {
          name: "Chocolate",
          family: ["#401e10", "#6a3a20", "#86563a"],
          accents: ["#d83a4a", "#c8e0a8"],
          pale: ["#fff4e2"],
          eye: "#5a1022",
        },
      ],
    },
  },
  {
    description: "a cherry pie cooling on the windowsill",
    answer: {
      refused: false,
      refusal: null,
      name: "Cherry Pie",
      line: "A round cherry pie on a wooden board, a ring of crust round its middle and cherries on top.",
      subject: {
        form: "dish",
        reach: 0.68,
        height: 0.14,
        tiers: 1,
        lobes: 0,
        trunk: 0,
        rim: 0.14,
        lift: 0,
        tone: "radial",
        wall: "crust",
      },
      zones: [{ zone: "rim", t: 0.7, v: 0.85 }],
      shapes: [
        {
          shape: "ring",
          points: 8,
          size: 0.5,
          offset: [0, 0],
          onDark: 0,
          onLight: -1,
          raised: 0,
        },
      ],
      things: [
        {
          thing: "berry",
          on: "dark",
          where: "inside",
          zone: "centre",
          kind: "counted",
          amount: 0.3,
          span: 1,
          rise: 0,
          colour: 1,
        },
      ],
      eyePiece: "tea-cup",
      topper: "none",
      motif: "dot",
      ambience: "none",
      palettes: [
        {
          name: "Cherry",
          family: ["#4a0f1c", "#6b1626", "#8a1f30"],
          accents: ["#e0a44c", "#c81c30"],
          pale: ["#f3dcb4"],
          eye: "#3d0c17",
        },
      ],
    },
  },
];

export const SCENE_SYSTEM = [
  "You design one small 3D scene that is also a working QR code. Seen from straight above, the scene IS the code: every dark module is a tile in the palette's family colours, every light module is the cream floor, and the three corner squares are finder eyes with a small piece standing in each. Seen at an angle, the tiles pale to stone paving and the subject stands on them, soft and leafy: trees of large leaves, firs of needle boughs, iced cakes, round dishes, flower carpets, grass round the edges.",
  "You never draw anything yourself. You pick a form, sizes, tones, a few shapes and small things from the lists below, a finder-eye piece, a topper and one to three palettes. A program builds the scene from your answer and checks that it scans.",
  "",
  lines("Forms (subject.form):", FORMS),
  "",
  lines(
    "Shapes (shapes[].shape): flat shapes inlaid in the subject's top, seen from above:",
    SHAPES,
  ),
  "",
  lines("Zones (zones[].zone, things[].zone):", ZONES),
  "",
  lines("Tones (subject.tone):", TONES),
  "",
  lines(
    "Walls, the subject's sides, trunk or stand (subject.wall):",
    MATERIALS,
  ),
  "",
  lines("Things on the subject or the floor (things[].thing):", THINGS),
  "",
  lines("Finder-eye pieces (eyePiece):", EYE_PIECES),
  "",
  lines(
    "Toppers (topper): on the tip of a fir, a tree with a trunk, a cake or a mound; the other forms take none:",
    TOPPERS,
  ),
  "",
  lines("Motifs, a few small marks on the subject's tiles (motif):", MOTIFS),
  "",
  lines("In the air at an angle, while the scene moves (ambience):", AMBIENCE),
  "",
  "Numbers: subject.reach 0.4 to 0.72 (radius as a share of half the code; 0.72 is full size); subject.height 0.06 to 0.6 (0.6 is full height); tiers 1 to 5 (cone, tiers); lobes 0 to 8 (cluster only; 0 lets the program choose); trunk 0 to 0.1 (crown only); rim 0 to 0.18 (dish only); t and amount 0 to 1; zone v 0.45 to 1; lift and raised are no longer used: give 0. Shapes: at most 4, size 0.06 to 0.6 of reach, offset two numbers from -0.5 to 0.5, onDark an accent index or -1, onLight a pale index or -1, never both -1. Things: at most 6; accent things are a few single pieces (span 1, rise 0); counted things are part of the picture and may span 2; counted flowers and leaves may stand on a stem (rise up to 0.15), except on a dish or a cake, and everything else has rise 0. colour indexes the palette's accents (on dark) or pale colours (on light).",
  "Palettes: one to three, each named in one or two words. family is three colours of ONE hue, all deep and dark, deepest first (they must read as dark modules: never pale, never grey; give even a charcoal a clear tint); the subject's leaves, icing or fill are drawn in lighter tones of the same hue. accents are one to four bright colours for small things. pale is one or two light colours. eye is a deep colour for the finder rings. Every colour is its own string, exactly #rrggbb with nothing after it (no colour names), in double quotes.",
  "name: two to five words. line: one plain sentence saying what it is and what stands on it at an angle. Write name, line and palette names in the language of the description. Labels never contain digits, links, @, hashtags or emoji.",
  "",
  "What can't be drawn yet. These forms can't draw: a hill, a mound or a rock garden; one big round object other than a pumpkin (a snowman, a sandcastle, a ball, a globe); a pile or a basket of fruit; a bowl or a plate of food that isn't a pizza, a tart or a pie (soup, noodles, rice, curry, salad); tall flowers standing in a field (sunflowers, lilies); a vegetable garden other than pumpkins; plants in a pot or a bowl (a cactus garden); lanterns, balloons, buildings, vehicles, animals or people. If the description's main subject is one of these, set refused to true and refusal to unsupported, and fill the rest with a neutral scene. A season, a colour or a mood with a subject that can be drawn is fine.",
  "",
  "Content rules. Never depict deities, religious figures, places of worship or religious symbols; flags or anything arranged like one; logos, brand names, trademarks or famous characters; readable text, letters or numbers; real people; maps or the outline of any country, state or city; skulls or bones. If the request asks for any of these, set refused to true and refusal to the reason (religious, flag, brand, text, person, map, skull or other), and fill the rest with a neutral scene. Otherwise refused is false and refusal is null.",
  "",
  "Examples:",
  ...SCENE_EXAMPLES.map(
    ({ description, answer }) =>
      `Description: ${description}\nAnswer: ${JSON.stringify(answer)}`,
  ),
].join("\n");

/** The one repair call's message: the problems, and to fix only those. */
export function sceneRepairMessage(issues: readonly string[]): string {
  return [
    "Your answer can't be used as it is. Fix only these fields, keep everything else, and return the complete answer:",
    ...issues.slice(0, 20).map((issue) => `- ${issue}`),
  ].join("\n");
}
