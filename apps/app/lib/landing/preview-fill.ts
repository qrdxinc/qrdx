import "server-only";

import {
  SAMPLE_ADDRESS,
  STRUCTURAL_KEYS,
  sampleText,
} from "@/lib/community/page-samples";
import { buildDemoContent, listTemplateDemos } from "@/lib/landing/demo";
import {
  getTemplate,
  type PageTemplate,
  type PageTemplateVariant,
} from "@/lib/landing/templates";
import {
  smallTemplatePhoto,
  TEMPLATE_MEDIA_PATH,
} from "@/lib/landing/templates/media";
import type { LandingBlock, LandingPageContent } from "@/types/landing";

// Example content for a community page template's PREVIEWS (its card, its
// own page, the kits and collections it's in). A template is stored
// scrubbed (lib/community/page-template.ts): every text its publisher
// didn't keep is a neutral sample ("Your name", "Button", "Link") and every
// picture is gone, so on a card it says nothing about what the template is
// for. Here each sample is shown as an example of its kind instead, taken
// from QRdx's own template of the same page type (lib/landing/templates,
// the /templates demos: fictional names, example.com links, 555 numbers,
// photos from public/images/templates, whose licence CREDITS.md records):
// the one the template is named after ("Appointments: Clinic" is the Clinic
// template), else the one whose name shares the most words with its name
// and description, else one picked by its id. Its blocks are matched by
// type and order; a block that template doesn't have takes the same block
// from another template, and a text its example block has nothing for
// takes the same field from any template, both picked by the id. So each
// template always shows the same example (a stable server render) and no
// two look alike.
//
// Only what's shown changes: what's stored and what "Use template" puts in
// the editor stay neutral. Text the publisher kept, links, emails, phone
// numbers and structural values (ids, enums, dates, colours) are left as
// they are. The examples are in English, like the samples.

type Props = Record<string, unknown>;

export interface PreviewFillOptions {
  /** The page's type ("booking") */
  pageType: string;
  /** The template's id: picks the example, so the same id shows the same one */
  seed?: string | null;
  /** The template's name and description, to match an example by */
  name?: string | null;
  description?: string | null;
}

const isRecord = (value: unknown): value is Props =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A small, stable hash of `text` (FNV-1a). */
function hash(text: string): number {
  let h = 0x81_1c_9d_c5;
  for (let index = 0; index < text.length; index++) {
    h ^= text.charCodeAt(index);
    h = Math.imul(h, 0x01_00_01_93);
  }
  return h >>> 0;
}

const pick = <T>(items: readonly T[], seed: string): T | undefined =>
  items.length > 0 ? items[hash(seed) % items.length] : undefined;

const demos = new Map<string, LandingPageContent | null>();

/** A template's demo content (its text and sample media), built once. */
function demoContent(type: string, variantId: string) {
  const key = `${type}/${variantId}`;
  if (!demos.has(key)) {
    try {
      demos.set(key, buildDemoContent(type, variantId));
    } catch {
      demos.set(key, null);
    }
  }
  return demos.get(key) ?? null;
}

let pool: Map<string, { type: string; block: LandingBlock }[]> | null = null;

/** Every demo's blocks by block type, with the page type they're from. */
function blockPool() {
  if (!pool) {
    pool = new Map();
    for (const { template, variant } of listTemplateDemos()) {
      for (const block of demoContent(template.type, variant.id)?.blocks ??
        []) {
        const list = pool.get(block.type) ?? [];
        list.push({ type: template.type, block });
        pool.set(block.type, list);
      }
    }
  }
  return pool;
}

const IGNORED_WORDS = new Set([
  "page",
  "pages",
  "template",
  "with",
  "your",
  "from",
  "that",
  "this",
  "they",
  "them",
  "have",
]);

const words = (text: string) =>
  new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length >= 4 && !IGNORED_WORDS.has(word)),
  );

/** The template of `type` the preview takes its example from. */
function exampleVariant(
  template: PageTemplate,
  seed: string,
  name: string,
  description: string,
): PageTemplateVariant {
  const title = name.trim().toLowerCase();
  const named = template.variants.find(
    (variant) =>
      title === variant.name.toLowerCase() ||
      title.endsWith(`: ${variant.name.toLowerCase()}`),
  );
  if (named) return named;
  const own = words(`${name} ${description}`);
  let best: PageTemplateVariant | null = null;
  let bestScore = 0;
  for (const variant of template.variants) {
    let score = 0;
    for (const word of words(`${variant.name} ${variant.description ?? ""}`)) {
      if (own.has(word)) score++;
    }
    if (score > bestScore) {
      best = variant;
      bestScore = score;
    }
  }
  return best ?? pick(template.variants, seed) ?? template.variants[0];
}

/** A picture from QRdx's template media: one of ours to show. */
function isOurPicture(value: unknown): value is Props {
  if (!isRecord(value) || typeof value.url !== "string") return false;
  try {
    return new URL(value.url).pathname.startsWith(TEMPLATE_MEDIA_PATH);
  } catch {
    return false;
  }
}

/** A list item that is (or holds) one of our pictures: a gallery photo. */
const isPictureItem = (value: unknown) =>
  isOurPicture(value) ||
  (isRecord(value) && Object.values(value).some(isOurPicture));

/** `value` with every template photo swapped for its half-size copy. */
function smallPhotos<T>(value: T): T {
  if (typeof value === "string") return smallTemplatePhoto(value) as T;
  if (Array.isArray(value)) return value.map(smallPhotos) as T;
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, smallPhotos(item)]),
    ) as T;
  }
  return value;
}

const isSampleAddress = (value: Props) =>
  Object.entries(SAMPLE_ADDRESS).every(
    ([key, sample]) => (value[key] ?? "") === sample,
  );

let fieldPool: Map<string, string[]> | null = null;

/** Where a text sits, for the field pool: "<block>|<parent key>|<key>". */
const fieldKey = (blockType: string, parentKey: string, key: string) =>
  `${blockType}|${parentKey}|${key}`;

/**
 * Every demo's texts by block type and field ("form|options|options",
 * "details|items|value"): the last resort for a sample whose example
 * block has nothing at the same place (a form without options).
 */
function textPool() {
  if (!fieldPool) {
    const pool = new Map<string, string[]>();
    const walk = (
      type: string,
      key: string,
      value: unknown,
      parent: string,
    ) => {
      if (typeof value === "string") {
        if (value.trim() && !/^[a-z]+:/i.test(value.trim())) {
          const list = pool.get(fieldKey(type, parent, key)) ?? [];
          list.push(value);
          pool.set(fieldKey(type, parent, key), list);
        }
      } else if (Array.isArray(value)) {
        for (const item of value) walk(type, key, item, key);
      } else if (isRecord(value)) {
        for (const [child, item] of Object.entries(value)) {
          walk(type, child, item, key);
        }
      }
    };
    for (const list of blockPool().values()) {
      for (const { block } of list) walk(block.type, "", block.props, "");
    }
    fieldPool = pool;
  }
  return fieldPool;
}

interface Walk {
  /** The block's type */
  type: string;
  /** Picks from the pools: the template's seed and the block's id */
  seed: string;
}

/**
 * `value` (at `path` in a block, walked the way the scrub walks it) with
 * its samples shown as the example's values at the same place, and the
 * pictures the scrub took out put back from the example.
 */
function fillValue(
  walk: Walk,
  key: string,
  value: unknown,
  parentKey: string,
  path: string[],
  example: unknown,
): unknown {
  if (typeof value === "string") {
    if (
      STRUCTURAL_KEYS.has(key) ||
      STRUCTURAL_KEYS.has(parentKey) ||
      !value.trim() ||
      value !== sampleText(walk.type, key, parentKey, path)
    ) {
      return value;
    }
    if (typeof example === "string" && example.trim()) return example;
    const others = textPool()
      .get(fieldKey(walk.type, parentKey, key))
      ?.filter((text) => text !== value);
    return pick(others ?? [], `${walk.seed}:${path.join(".")}`) ?? value;
  }
  if (Array.isArray(value)) {
    const examples = Array.isArray(example) ? example : [];
    // A gallery whose photos were taken out shows the example's.
    if (value.length === 0 && examples.some(isPictureItem)) {
      return smallPhotos(examples.filter(isPictureItem));
    }
    return value.map((item, index) =>
      fillValue(
        walk,
        key,
        item,
        key,
        [...path, String(index)],
        examples.length > 0 ? examples[index % examples.length] : undefined,
      ),
    );
  }
  if (!isRecord(value)) return value;
  const from = isRecord(example) ? example : {};
  if (key === "address" && isSampleAddress(value)) {
    return isRecord(example) && typeof example.street === "string"
      ? { ...value, ...example }
      : value;
  }
  const next: Props = {};
  for (const [childKey, child] of Object.entries(value)) {
    next[childKey] = fillValue(
      walk,
      childKey,
      child,
      key,
      [...path, childKey],
      from[childKey],
    );
  }
  // A picture slot the scrub emptied (a photo, a cover, a logo).
  for (const [childKey, child] of Object.entries(from)) {
    if (!(childKey in value) && isOurPicture(child)) {
      next[childKey] = smallPhotos(child);
    }
  }
  return next;
}

/** The same kind of block from another template: of this page type first. */
function otherExample(block: LandingBlock, pageType: string, seed: string) {
  const candidates = blockPool().get(block.type) ?? [];
  const by = `${seed}:${block.id}`;
  return (
    pick(
      candidates.filter((item) => item.type === pageType),
      by,
    ) ?? pick(candidates, by)
  )?.block;
}

/**
 * `content` (a community page template, as stored) with example content
 * where it has neutral samples, for previews only. Never pass the result
 * to anything that saves or copies the template.
 */
export function fillTemplatePreview(
  content: LandingPageContent,
  { pageType, seed, name, description }: PreviewFillOptions,
): LandingPageContent {
  const template = getTemplate(pageType);
  if (!template) return content;
  const key = seed || content.blocks.map((block) => block.id).join(",");
  const variant = exampleVariant(template, key, name ?? "", description ?? "");
  const example = demoContent(pageType, variant.id);
  const seen = new Map<string, number>();
  const blocks = content.blocks.map((block) => {
    const nth = seen.get(block.type) ?? 0;
    seen.set(block.type, nth + 1);
    const same = example?.blocks.filter((item) => item.type === block.type);
    const source =
      same?.[nth] ?? same?.[0] ?? otherExample(block, pageType, key);
    const walk = { type: block.type, seed: `${key}:${block.id}` };
    return {
      ...block,
      props: fillValue(walk, "", block.props, "", [], source?.props) as Props,
    };
  });
  const logo = example?.theme.logo;
  const theme =
    !content.theme.logo && logo && isOurPicture(logo)
      ? { ...content.theme, logo: smallPhotos(logo) }
      : content.theme;
  return { ...content, theme, blocks };
}

/** What a community card or page passes to show its template's example. */
export function templateExample(item: {
  id: string | null;
  slug: string;
  name: string;
  description: string | null;
  page?: { type: string };
}): PreviewFillOptions | undefined {
  return item.page
    ? {
        pageType: item.page.type,
        seed: item.id ?? item.slug,
        name: item.name,
        description: item.description,
      }
    : undefined;
}
