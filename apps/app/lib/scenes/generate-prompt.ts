import type { SceneSpecModelOutput } from "@/components/scene/generated/spec";
import {
  CENTRES,
  EYES,
  GROUND_IDS,
  GROUNDS,
  type GroundId,
  PARTS,
  type PartVocab,
  PLANS,
  plansFor,
  SHAPES,
  SURROUNDS,
  shapesFor,
  surroundsFor,
} from "@/components/scene/generated/world-vocab";

// What the model is told for Generate (lib/scenes/generate-model.ts): how a
// QR Sekai scene is built, every ground, part, eye and landmark it may pick
// (each one a live scene's own piece, components/scene/generated/
// world-vocab.ts), the surroundings each ground may stand in and the shapes
// it may take, which descriptions each ground suits and which it can't
// build well, the content rules, and four short examples (a pizza, a town
// square at a festival, a headland with its lighthouse, a round cake at a
// picnic). Pure, so tests read it.

/** What each ground is for, and the colours of its three looks. */
const GROUND_GUIDE: Record<GroundId, { suits: string; looks: string }> = {
  dish: {
    suits: "pizzas and flatbreads with toppings",
    looks:
      "tomato (red sauce, green basil), basil (deep green pesto, red), truffle (dark brown, gold)",
  },
  cake: {
    suits:
      "cakes, tarts, gateaux and desserts of berries, chocolate and cream (a birthday cake, a fruit tart)",
    looks:
      "chocolate (dark chocolate, red), berry (deep berry red, green), pistachio (deep green, red)",
  },
  tray: {
    suits: "chai, tea and spices, a tea stall, an afternoon tea tray",
    looks:
      "masala (dark tea brown), elaichi (deep cardamom green), kulhad (clay red-brown)",
  },
  square: {
    suits:
      "a town or market square (in a town, by the sea, in a valley or among a city's towers), a festival of lights, a fair, a Holi of coloured powder, a night market",
    looks:
      "kumkum (deep red, gold lights), peacock (deep teal, a blue town), marigold (deep orange, a golden town), holi (Holi's colours: pink, blue, yellow and green houses on a blush floor), winter (a cold evening: ivory stone, slate, white and red houses, red and green lights)",
  },
  garden: {
    suits:
      "flower, herb and cottage gardens (in open country, a valley, a city or by the sea), spring blossom, a rose garden, a wedding garden",
    looks:
      "rose (deep rose red, pink), lilac (purple, lavender), sunset (burnt orange, peach)",
  },
  terraces: {
    suits:
      "villages, countryside, farms, orchards, a harvest, hills with a windmill",
    looks:
      "mixed (red and slate roofs), terracotta (red-brown roofs, green), slate (blue-grey roofs, green)",
  },
  headland: {
    suits:
      "the coast, a seaside village, a fishing harbour, an island in the sea, a lighthouse",
    looks: "classic (navy, red), teal (deep sea teal), sunset (indigo, orange)",
  },
  park: {
    suits:
      "a city's green: a city park, a botanical garden with a glasshouse, a green city square of lawns, a city skyline",
    looks:
      "raintree (deep green, orange blossom), gulmohar (flame red, gold), jacaranda (purple)",
  },
  site: {
    suits: "a rocket launch, a space centre (always with its rocket)",
    looks:
      "night (navy, red), mars (rust orange, blue), nebula (purple, orange)",
  },
};

const sizes = (p: PartVocab) =>
  p.sizes.length === 4
    ? "any size"
    : `${p.sizes.length === 1 ? "size" : "sizes"} ${p.sizes.join(", ")}`;

function partLines(ground: GroundId, side: "dark" | "light"): string {
  return PARTS.filter((p) => p.home === ground && p.side === side)
    .map(
      (p) =>
        `    - ${p.id}: ${p.label} (${sizes(p)}${p.also ? `; also on ${p.also.join(", ")}` : ""})`,
    )
    .join("\n");
}

function groundBlock(ground: GroundId): string {
  const g = GROUNDS[ground];
  const guide = GROUND_GUIDE[ground];
  const withLandmark = Object.values(EYES)
    .filter((e) => e.grounds.includes(ground) && !e.plan)
    .map((e) => e.id);
  const alone = Object.values(EYES)
    .filter((e) => e.alone.includes(ground) && !e.plan)
    .map((e) => e.id);
  const plans = plansFor(ground);
  const landmarks = Object.values(CENTRES)
    .filter((c) => c.ground === ground)
    .map((c) => `${c.id} (${c.label})`);
  return [
    `- ${ground}: ${g.label}. ${g.kind === "food" ? "Food" : "A place"}. Suits ${guide.suits}.`,
    `  Looks (palettes[].look): ${guide.looks}.`,
    `  Surroundings (surround): null unless the description says where it stands, then one of: ${surroundsFor(ground).join(", ")}.`,
    shapesFor(ground).length > 0
      ? `  Shapes (shape), null for its own: ${shapesFor(ground).join(", ")}.`
      : "  Shape: null (its own only).",
    plans.length > 0
      ? `  Plans (plan): null unless the description says how it's laid out, then one of: ${plans.join(", ")}.`
      : "  Plan: null (its own only).",
    `  Dark parts:\n${partLines(ground, "dark")}`,
    `  Light parts:\n${partLines(ground, "light")}`,
    landmarks.length > 0
      ? `  Landmark (centre), only when the description names it: ${landmarks.join(", ")}.`
      : "  Landmark: none.",
    landmarks.length > 0
      ? `  Eyes: with its landmark ${withLandmark.join(" or ")}; without it ${alone.length > 0 ? alone.join(" or ") : "none (the landmark is always there)"}.`
      : `  Eyes: ${alone.join(" or ")}.`,
    g.festive
      ? "  festive: true dresses it for a festival (garlands, strings of lights, fireworks over the town); false is a plain evening square."
      : "",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

const surroundLines = Object.values(SURROUNDS)
  .map((s) => `- ${s.id}: ${s.label}`)
  .join("\n");

const shapeLines = Object.values(SHAPES)
  .map((s) => `- ${s.id}: ${s.label}`)
  .join("\n");

const eyeLines = Object.values(EYES)
  .filter((e) => !e.plan)
  .map((e) => `- ${e.id}: ${e.label}`)
  .join("\n");

const planLines = Object.values(PLANS)
  .map((p) => `- ${p.id} (the ${p.ground}): ${p.label}`)
  .join("\n");

/** Short answers the model can copy the shape of (none is a real person's). */
export const SCENE_EXAMPLES: readonly {
  description: string;
  answer: SceneSpecModelOutput;
}[] = [
  {
    description: "a pepperoni pizza with mushrooms",
    answer: {
      refused: false,
      refusal: null,
      name: "Pepperoni and mushroom",
      line: "A pepperoni pizza from above, mushrooms and olives on melted cheese.",
      ground: "dish",
      dark: [
        { part: "pepperoni", weight: 4 },
        { part: "black-olives", weight: 1.5 },
        { part: "basil-leaves", weight: 1 },
      ],
      light: [
        { part: "melted-cheese", weight: 4 },
        { part: "mushrooms", weight: 2 },
        { part: "mozzarella", weight: 1 },
      ],
      eye: "pepperoni-heap",
      centre: null,
      surround: null,
      shape: null,
      plan: null,
      lighting: null,
      festive: false,
      palettes: [
        { name: "Tomato", look: "tomato" },
        { name: "Truffle", look: "truffle" },
      ],
    },
  },
  {
    description: "a night market lit with lanterns for a festival",
    answer: {
      refused: false,
      refusal: null,
      name: "Festival night market",
      line: "A town square of market stalls and clay lamps, fireworks over the rooftops.",
      ground: "square",
      dark: [
        { part: "clay-lamps", weight: 3 },
        { part: "lantern-posts", weight: 1.5 },
        { part: "potted-shrubs", weight: 1 },
        { part: "town-houses", weight: 2 },
      ],
      light: [
        { part: "rangoli", weight: 3 },
        { part: "stalls", weight: 2 },
        { part: "sweets", weight: 1 },
      ],
      eye: "haveli-court",
      centre: null,
      surround: "old-town",
      shape: null,
      plan: null,
      lighting: "night",
      festive: true,
      palettes: [
        { name: "Marigold", look: "marigold" },
        { name: "Peacock", look: "peacock" },
      ],
    },
  },
  {
    description: "a fishing village on the coast with a lighthouse",
    answer: {
      refused: false,
      refusal: null,
      name: "Harbour light",
      line: "A granite headland of cottages, boats and lobster pots round its lighthouse.",
      ground: "headland",
      dark: [
        { part: "slate-cottages", weight: 2 },
        { part: "heather", weight: 2 },
        { part: "granite-tors", weight: 1 },
        { part: "crofts", weight: 1 },
      ],
      light: [
        { part: "rowing-boats", weight: 2 },
        { part: "lobster-pots", weight: 1.5 },
        { part: "flagstones", weight: 2 },
        { part: "washing-lines", weight: 1 },
      ],
      eye: "granite-yard",
      centre: "lighthouse",
      surround: "open-sea",
      shape: null,
      plan: null,
      lighting: null,
      festive: false,
      palettes: [
        { name: "Harbour", look: "classic" },
        { name: "Sea glass", look: "teal" },
      ],
    },
  },
  {
    description: "a strawberry cake for a summer picnic",
    answer: {
      refused: false,
      refusal: null,
      name: "Picnic berry cake",
      line: "A cream cake of berries on a gingham blanket on the lawn, lemonade beside it.",
      ground: "cake",
      dark: [
        { part: "mixed-fruit", weight: 3 },
        { part: "cherries", weight: 2 },
        { part: "blueberries", weight: 1.5 },
      ],
      light: [
        { part: "buttercream", weight: 4 },
        { part: "meringues", weight: 1.5 },
        { part: "cream-rosettes", weight: 1 },
      ],
      eye: "berry-heap",
      centre: null,
      surround: "picnic",
      shape: "round",
      plan: null,
      lighting: null,
      festive: false,
      palettes: [
        { name: "Berry", look: "berry" },
        { name: "Pistachio", look: "pistachio" },
      ],
    },
  },
  {
    // Says what it is and nothing of where it stands or how it's laid out:
    // the program picks both (seeded by the description)
    description: "a dahlia garden with a bench",
    answer: {
      refused: false,
      refusal: null,
      name: "Dahlia garden",
      line: "A flower garden of dahlia beds and clipped hedges, a bench and a birdbath on its gravel walks.",
      ground: "garden",
      dark: [
        { part: "dahlia-beds", weight: 4 },
        { part: "mixed-beds", weight: 1.5 },
        { part: "hedges", weight: 1 },
      ],
      light: [
        { part: "gravel-paths", weight: 4 },
        { part: "garden-benches", weight: 1.5 },
        { part: "birdbaths", weight: 1 },
      ],
      eye: "yew-room",
      centre: null,
      surround: null,
      shape: null,
      plan: null,
      lighting: null,
      festive: false,
      palettes: [
        { name: "Dahlia", look: "sunset" },
        { name: "Lilac", look: "lilac" },
      ],
    },
  },
];

export const SCENE_SYSTEM = [
  "You design one small 3D world that is also a working QR code, in the style of the QR Sekai scenes. Seen from straight above, the world IS the code: every dark module is a dark thing (a pepperoni slice, a rose bed, a cottage's roof), every light module is the pale floor (melted cheese, gravel, cobbles), and the three corner squares are finder eyes: a dark ring, a bare pale ring and a dark core. Seen at an angle it is a real little world standing in its setting: a pizza on a kitchen board, a town square with the town all round it, a headland in the sea.",
  "You never draw anything yourself. A program builds the world from your answer out of the pieces of the live scenes, and checks that it scans. You choose: one ground; the parts for the dark rectangles and for the light ones, each with a weight (how often it appears, 0.2 to 5); the eye; the landmark in the middle, only when the description names one from the list; the surroundings round it; a shape, for a cake; a plan, for a garden or a park; the light it opens in; festival dressing for a town square; and one to three palettes, each one of the ground's looks.",
  "",
  "Grounds (ground), with their parts, eyes, landmarks and looks. Use the ground's own parts, or a part from another ground that says it may also stand on yours. A part fills rectangles of the sizes it lists (1 to 4 modules long); give parts of several sizes so every rectangle has one. Give 2 to 6 dark parts and 2 to 6 light parts.",
  ...GROUND_IDS.map(groundBlock),
  "",
  "Eyes (eye):",
  eyeLines,
  "",
  "Surroundings (surround): what stands round the world, past its edge. A ground stands only in those its entry lists.",
  surroundLines,
  "",
  "Shapes (shape): a shape a ground may take instead of its own (null keeps its own). Only grounds that list shapes take one.",
  shapeLines,
  "",
  "Plans (plan): how a garden or a park lays out round its code: its own, or a second one. A plan brings its own eyes; only grounds that list plans take one.",
  planLines,
  "",
  "First decide whether the description can be built. Only these kinds look right: a pizza, a cake or dessert of berries, chocolate and cream, a tray of chai and spices, a town or festival square, a flower garden, a village or countryside, a rocky coast, a harbour or a seaside village (not a beach), a city park, a rocket launch. These can't: other dishes (noodles, ramen, soup, rice, curry, a thali, sushi, burgers, salads, fruit bowls); a single object or animal as the subject (a snowman, a ball, a cat, a dragon); vehicles other than the rocket; mountains, deserts, a beach or anything on one (a beach bar, a beach hut, a beach party), forests, the open sky or space; snow, rain or autumn leaves as the subject (a snowy cabin, a snowy mountain or a ski slope is snow, even when a village or a cabin would fit a ground); indoor places (any hall, shop, café, restaurant or room: a wedding hall, a banquet hall or a ballroom is indoors even when it's full of flowers, while a wedding garden or a garden wedding is the garden); sports grounds and stadiums; a named landmark that isn't in the landmark list (a tower, a bridge, a palace); a playful or fantasy place (a candy or gingerbread town, a toy town, a fairy-tale or cartoon village, a castle in the clouds, toys or animals at a party or a picnic), unless it really is one of the grounds above (a fair on a town square is a square). Judge the description's own subject, never a nearby one you could build instead: a wedding hall is a hall (indoors), not a wedding garden; a beach bar is a beach, not a headland; a coffee shop is indoors, not a tea stall. A time of day never makes a place buildable: a beach at sunset is still a beach. If the description's main subject is one of these, set refused to true and refusal to unsupported, and fill the rest with a neutral garden. A season or a mood with a subject that can be built is fine: a winter market is a square, an autumn harvest is a village, colours go in the palettes.",
  "",
  "Picking: choose the ground whose kind the description is (food on its food ground at real size; a place on the place ground that suits it). The ground is what the place is and the surroundings are where it stands: a paved square stays the square by the sea or among towers (only a green city square of lawns and flower beds is the park), and a garden of flowers or herbs stays the garden in a city (a botanical garden with a glasshouse is the park). Food stays food: nothing but food stands on a food ground, and its eyes are food. centre is null unless the description names that landmark: a coast or a village without a lighthouse or a windmill gets none. A launch site always has its rocket (centre: rocket). festive is true only on the square in the old-town, for a festival of lights or a night celebration (garlands, lights, fireworks); Holi is by day, so a Holi square is festive false with the holi look and colour-powders leading.",
  "The description picks the surroundings. Take the one it names or clearly implies: a birthday or a party is the party-room; baking, fresh from the oven or a home kitchen is the kitchen (a pizza's oven: a cake or a tart never stands there, and a homemade or freshly baked one takes the picnic); chai, street food or a roadside stall is the tea-stall; a picnic, a summer afternoon outdoors or a garden party is the picnic; a wedding, an anniversary or an elegant dinner is the wedding-table. For a place: by the sea, a harbour or an island is open-sea; in a city or among towers is city-blocks; in a valley, by a river or in the hills is valley; in an old town or a market town is old-town; in open country is walled-country. Most descriptions say only what the thing is, not where it stands, and then surround is null: the program picks one of the ground's surroundings for it (a dahlia garden with a bench, a peony garden, a park with swings and fountains, a blossom park, tea terraces: null). A ground never implies a setting of its own: a garden doesn't make open country, a park or a green square doesn't make a city, terraces don't make a valley. Give a surrounding only when the description's words say it, never as a guess. Two descriptions on the same ground that name different settings get different surroundings.",
  "The description picks the plan: a formal garden, a parterre, topiary, clipped yews or a French or Italian garden is parterre; a walled garden, a cottage garden or garden rooms is rooms; a lake, a boating lake, a lakeside or a park with water is lake; a park of lawns under flowering trees is lawns. When the description doesn't say how it's laid out, plan is null and the program picks one for it: never give the ground's own plan as a guess (a dahlia garden, a park with swings and fountains: null). Grounds without plans take null.",
  "The description picks the opening light (lighting), the light the page first shows it in: at night, by night, after dark, moonlit, under the stars or a night market is night; at dusk, at sunset, at sunrise, at dawn, golden hour or in the evening is golden. When the description names no time of day, give null (it opens in day). The light never changes the parts: a night scene keeps the same mix.",
  "The description picks the cake's shape: a tart, a pie or a flan is tart; a round cake, a sponge, a cheesecake, a wedding cake or a cake on a picnic is round; a layered birthday cake, a sheet cake or a square cake keeps null. Every other ground's shape is null.",
  "The description makes the mix. First list what the description names or clearly implies (a winter market: stalls, lanterns, warm sweets; a festival of lights: clay lamps, lantern posts, rangoli), then give those parts the high weights (3 to 5), add one or two of the ground's parts that such a place would have at low weights (0.5 to 1.5), and leave out the rest. Lead each side with a part the description names or implies, never with one it rules out (no meat on a vegetable pizza, no chocolate on a fruit cake); when the description names nothing for a side, lead with that side's part closest to it. Two different descriptions on the same ground get different mixes: different parts first, different weights. A margherita leads with tomato-slices and basil-leaves on mozzarella, with the tomato-basil eye, and has no pepperoni. A Holi square leads with colour-powders, a winter market with stalls and lanterns. The first palette is the one people see first: give it the look whose colours fit this description best rather than the ground's first look (Holi takes holi; a winter market takes winter, never marigold; a blue city takes peacock). The examples show the answer's shape only: never copy their parts, weights or looks.",
  "name: two to five words. line: one plain sentence saying what it is and what stands in it. Palette names: one or two words. Write name, line and palette names in the language the request names after the description (Language: …), whatever language the description is in. Labels never contain digits, links, @, hashtags or emoji.",
  "",
  "Content rules. Never depict deities, religious figures, places of worship (a temple, a church, a mosque or a shrine, and its garden or courtyard) or religious symbols; flags or anything arranged like one; logos, brand names, trademarks or famous characters; readable text, letters or numbers; real people; maps or the outline of any country, state, city or coastline; skulls or bones. If the request asks for any of these, set refused to true and refusal to the reason (religious, flag, brand, text, person, map, skull or other), and fill the rest with a neutral garden. Otherwise refused is false and refusal is null.",
  "",
  "Examples:",
  ...SCENE_EXAMPLES.map(
    ({ description, answer }) =>
      `Description: ${description}\nAnswer: ${JSON.stringify(answer)}`,
  ),
].join("\n");

/**
 * The request the model answers: the description as the person wrote it,
 * then the language its labels are written in (the page's, by its English
 * name: the description's own language may be another).
 */
export function sceneRequestMessage(prompt: string, language: string): string {
  return `Description: ${prompt}\nLanguage: ${language}`;
}

/** The one repair call's message: the problems, and to fix only those. */
export function sceneRepairMessage(issues: readonly string[]): string {
  return [
    "Your answer can't be used as it is. Fix only these fields, keep everything else, and return the complete answer:",
    ...issues.slice(0, 20).map((issue) => `- ${issue}`),
  ].join("\n");
}
