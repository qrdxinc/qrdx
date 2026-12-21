// A dynamic code's link preview: the card chat and social apps show when its
// short link is shared (qr_code.link_preview). Client-safe and pure: the code
// page's panel, the server actions, the REST API and the short link
// (app/q/[slug]/resolve.ts) all read these rules. The MCP tools don't take a
// link preview yet: their definitions stay as reviewed until the listing
// review clears (#1183).

import { z } from "zod";

/**
 * The longest title and description the apps show before cutting them off
 * (X documents 70 and 200 for its cards; the other apps cut about the same
 * or earlier).
 */
export const LINK_PREVIEW_TITLE_MAX = 70;
export const LINK_PREVIEW_DESCRIPTION_MAX = 200;
export const LINK_PREVIEW_IMAGE_URL_MAX = 2048;

export interface LinkPreview {
  title: string | null;
  description: string | null;
  /** An https image URL (an uploaded file's link, or any public image) */
  image: string | null;
}

// `next dev` serves uploads from http://localhost: allowed there only.
const allowsHttp = process.env.NODE_ENV === "development";

/** Whether `value` is an image link the apps can fetch: https, absolute. */
export function isPreviewImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || (allowsHttp && url.protocol === "http:")) &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

const text = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} can be up to ${max} characters`)
    .nullish()
    // Line breaks read as spaces in every card.
    .transform((value) => value?.replace(/\s+/g, " ") || null);

/**
 * The fields as the API and the code page send them; empty
 * strings and null clear a field. The whole object as null clears the preview.
 */
export const linkPreviewSchema = z
  .object({
    title: text(LINK_PREVIEW_TITLE_MAX, "The preview title").describe(
      `The card's title, up to ${LINK_PREVIEW_TITLE_MAX} characters`,
    ),
    description: text(
      LINK_PREVIEW_DESCRIPTION_MAX,
      "The preview description",
    ).describe(
      `The card's description, up to ${LINK_PREVIEW_DESCRIPTION_MAX} characters`,
    ),
    image: z
      .string()
      .trim()
      .max(
        LINK_PREVIEW_IMAGE_URL_MAX,
        `The image link can be up to ${LINK_PREVIEW_IMAGE_URL_MAX} characters`,
      )
      .refine((value) => !value || isPreviewImageUrl(value), {
        message: "The preview image needs a full https:// link",
      })
      .nullish()
      .transform((value) => value || null)
      .describe(
        "The card's image: a full https:// link to a public image, such as an uploaded file's link. 1200×630 JPEG or PNG works best.",
      ),
  })
  .strict();

export type LinkPreviewInput = z.input<typeof linkPreviewSchema>;

/** Whether a preview has anything to show; an empty one is stored as null. */
export function hasLinkPreview(
  preview: LinkPreview | null | undefined,
): preview is LinkPreview {
  return Boolean(
    preview && (preview.title || preview.description || preview.image),
  );
}

/** A parsed preview, or null when it has nothing to show. */
export function normalizeLinkPreview(
  input: LinkPreviewInput | null | undefined,
): LinkPreview | null {
  if (!input) return null;
  const parsed = linkPreviewSchema.parse(input);
  const preview: LinkPreview = {
    title: parsed.title ?? null,
    description: parsed.description ?? null,
    image: parsed.image ?? null,
  };
  return hasLinkPreview(preview) ? preview : null;
}

/**
 * The stored column as a preview: null when it's empty or doesn't pass the
 * rules any more (it is read on every bot fetch, so it never throws).
 */
export function parseLinkPreview(value: unknown): LinkPreview | null {
  if (!value || typeof value !== "object") return null;
  const parsed = linkPreviewSchema.safeParse(value);
  if (!parsed.success) return null;
  const preview: LinkPreview = {
    title: parsed.data.title ?? null,
    description: parsed.data.description ?? null,
    image: parsed.data.image ?? null,
  };
  return hasLinkPreview(preview) ? preview : null;
}
