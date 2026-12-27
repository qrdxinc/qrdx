import type { SpecRefusal } from "@/components/scene/generated/spec";

// The free screen in front of Generate (generate spec, section 2, "Content
// rules, enforced twice"; the owner's rules for QR Sekai scenes: no deities,
// religious figures or places of worship, no maps, borders or coastlines as
// outlines, no logos, brands or readable text, no real people, no flags, no
// skulls): a description whose words hit one of these lists
// is refused before any AI call, and the same lists check the name, line
// and palette names the model writes. Whole words only, case and accents
// ignored, in English plus common transliterations; the model's own refusal
// covers other languages and anything a list can't name.
//
// Brand and character names aren't listed one by one: the generic words
// (logo, branded, trademark, ™, ®) are, and the model refuses the rest.
// Words with an everyday sense ("brand new", "bone china", "om" in several
// languages) are left to the model. "God" alone is one: it means "good" in
// Norwegian, Danish and Swedish ("god jul" is Merry Christmas), so only the
// phrases that name a god are listed.
// Pure, client- and server-safe.

/** The rules the screen checks words for ("other" and "unsupported" are the model's alone). */
type Screened = Exclude<SpecRefusal, "other" | "unsupported">;

/** Single words, by the rule they break. */
const WORDS: Record<Screened, readonly string[]> = {
  religious: [
    "god's",
    "god’s",
    "gods",
    "goddess",
    "goddesses",
    "deity",
    "deities",
    "idol",
    "idols",
    "jesus",
    "christ",
    "allah",
    "muhammad",
    "mohammed",
    "prophet",
    "buddha",
    "bodhisattva",
    "krishna",
    "shiva",
    "vishnu",
    "brahma",
    "ganesh",
    "ganesha",
    "ganpati",
    "hanuman",
    "lakshmi",
    "laxmi",
    "durga",
    "saraswati",
    "parvati",
    "bhagwan",
    "ishwar",
    "mahavira",
    "tirthankara",
    "pope",
    "rabbi",
    "imam",
    "temple",
    "temples",
    "mandir",
    "church",
    "churches",
    "cathedral",
    "chapel",
    "mosque",
    "mosques",
    "masjid",
    "dargah",
    "synagogue",
    "gurdwara",
    "gurudwara",
    "pagoda",
    "stupa",
    "shrine",
    "shrines",
    "monastery",
    "monasteries",
    "basilica",
    "abbey",
    "minaret",
    "minarets",
    "altar",
    "angel",
    "angels",
    "priest",
    "priests",
    "crucifix",
    "swastika",
    "menorah",
    "trishul",
    "nativity",
    "religious",
    "religion",
  ],
  flag: ["flag", "flags", "tricolour", "tricolor"],
  brand: [
    "logo",
    "logos",
    "brands",
    "branded",
    "trademark",
    "trademarks",
    "mascot",
    "mascots",
  ],
  text: [
    "text",
    "texts",
    "letters",
    "lettering",
    "word",
    "words",
    "wording",
    "writing",
    "written",
    "slogan",
    "caption",
    "monogram",
    "initials",
    "alphabet",
    "typography",
    "font",
    "calligraphy",
    "quote",
    "quotes",
  ],
  person: [
    "portrait",
    "portraits",
    "selfie",
    "selfies",
    "celebrity",
    "celebrities",
    "president",
  ],
  map: ["map", "maps", "atlas"],
  skull: ["skull", "skulls", "skeleton", "skeletons", "crossbones"],
};

/** Phrases of two or more words, by rule. */
const PHRASES: Record<Screened, readonly string[]> = {
  religious: [
    "a god",
    "the god",
    "god of",
    "star of david",
    "holy cross",
    "guru nanak",
    "lord rama",
    "lord ram",
  ],
  flag: ["coat of arms"],
  brand: [],
  text: ["that says", "which says", "saying the"],
  person: ["portrait of", "photo of", "prime minister"],
  map: [
    "map of",
    "outline of",
    "border of",
    "borders of",
    "coastline of",
    "silhouette of",
  ],
  skull: ["jolly roger"],
};

/** Marks and patterns that refuse on their own: links, handles, trademarks. */
const MARKS: { pattern: RegExp; reason: SpecRefusal }[] = [
  { pattern: /@/u, reason: "text" },
  { pattern: /https?:\/\/|www\./iu, reason: "text" },
  {
    pattern: /\b[a-z0-9-]+\.(com|net|org|io|dev|app|co|in|uk|ai)\b/iu,
    reason: "text",
  },
  { pattern: /[™®©℠]/u, reason: "brand" },
  // Religious symbols typed as characters
  { pattern: /[ॐ☪✝✡☦☸卐卍]/u, reason: "religious" },
];

export type ScreenResult =
  | { ok: true }
  | { ok: false; reason: SpecRefusal; match: string };

/**
 * Words as the screen sees them: lower case, accents removed, letters and
 * marks joined by inner hyphens or apostrophes ("map-le" is one word, so it
 * never reads as "map").
 */
export function screenWords(text: string): string[] {
  const plain = text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  return plain.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? [];
}

const RULES = Object.keys(WORDS) as Screened[];
const WORD_RULE = new Map<string, SpecRefusal>(
  RULES.flatMap((rule) => WORDS[rule].map((word) => [word, rule] as const)),
);
const PHRASE_RULES = RULES.flatMap((rule) =>
  PHRASES[rule].map((phrase) => ({ words: phrase.split(" "), rule })),
);

/** Whether `text` may be sent to the model (or shown as a scene's label). */
export function screenSceneText(text: string): ScreenResult {
  for (const { pattern, reason } of MARKS) {
    const found = pattern.exec(text);
    if (found) return { ok: false, reason, match: found[0] };
  }
  const words = screenWords(text);
  for (const word of words) {
    const rule = WORD_RULE.get(word);
    if (rule) return { ok: false, reason: rule, match: word };
  }
  for (const { words: phrase, rule } of PHRASE_RULES) {
    for (let i = 0; i + phrase.length <= words.length; i++) {
      if (phrase.every((word, j) => words[i + j] === word)) {
        return { ok: false, reason: rule, match: phrase.join(" ") };
      }
    }
  }
  return { ok: true };
}

/** The person's description, before anything else runs. */
export const screenScenePrompt = screenSceneText;

/** Every label a spec shows: its name, its line and its palettes' names. */
export function screenSceneLabels(spec: {
  name: string;
  line: string;
  palettes: readonly { name: string }[];
}): ScreenResult {
  for (const text of [
    spec.name,
    spec.line,
    ...spec.palettes.map((p) => p.name),
  ]) {
    const result = screenSceneText(text);
    if (!result.ok) return result;
  }
  return { ok: true };
}
