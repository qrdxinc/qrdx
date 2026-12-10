// The neutral sample text a community page template stores in place of what
// its publisher wrote (./page-template.ts scrubs with it), and what its
// previews recognise as a sample to show example content over
// (lib/landing/preview-fill.ts). One table, so the two can't drift apart.
// Safe to import anywhere.

/** Neutral sample text by field name; anything else becomes "Text". */
const SAMPLE_TEXT: Record<string, string> = {
  title: "Title",
  subtitle: "A line about you",
  eyebrow: "Label",
  heading: "Heading",
  body: "A few words about this.",
  description: "A short description.",
  label: "Link",
  name: "Name",
  note: "A note",
  jobTitle: "Your job title",
  bio: "A line about you",
  company: "Your company",
  firstName: "Your",
  lastName: "Name",
  venue: "Venue",
  organizer: "Organizer",
  headline: "Your offer",
  terms: "Terms apply.",
  caption: "Caption",
  alt: "",
  submitLabel: "Send",
  successMessage: "Thank you!",
  question: "Your question",
  placeholder: "",
  priceNote: "",
  openLabel: "Open",
};
/** Sample text that depends on the block. */
const BLOCK_SAMPLE_TEXT: Record<string, Record<string, string>> = {
  header: { title: "Your name" },
  event: { title: "Event name" },
  menu: { title: "Section", name: "Item" },
  button: { label: "Button" },
  coupon: { headline: "Your offer" },
  "address-map": { name: "Place name" },
};
const SAMPLE_FALLBACK = "Text";

/**
 * The sample for a text field: `key` is the field's name, `parentKey` the
 * name of the object or list it sits in ("" at the top of a block), and
 * `path` its path in the block's props ("items", "0", "label").
 */
export function sampleText(
  blockType: string,
  key: string,
  parentKey: string,
  path: readonly string[],
): string {
  if (parentKey === "options") {
    return `Option ${Number(path.at(-1) ?? 0) + 1}`;
  }
  return (
    BLOCK_SAMPLE_TEXT[blockType]?.[key] ?? SAMPLE_TEXT[key] ?? SAMPLE_FALLBACK
  );
}

/**
 * Values kept as they are: structure, never something a person wrote
 * about themselves. Everything else is replaced (fail-closed).
 */
export const STRUCTURAL_KEYS: ReadonlySet<string> = new Set([
  "id",
  "type",
  "barcode",
  "validFrom",
  "validUntil",
  "start",
  "end",
  "open",
  "close",
  "timeZone",
  "timezone",
  "currency",
  "network",
  "platform",
  "security",
  "font",
  "headingFont",
  "layout",
  "style",
  "size",
  "align",
  "shape",
  "avatarShape",
  "buttonShape",
  "texture",
  "spacing",
  "columns",
  "variant",
  "diet",
  "allergens",
  "fileId",
]);

/** The postal address a template stores in place of a real one. */
export const SAMPLE_ADDRESS = {
  street: "123 Main Street",
  city: "Springfield",
  region: "",
  postalCode: "",
  country: "",
};
