import { getPlanLimits } from "@/lib/plans";
import { SHORT_LINK_BASE } from "@/lib/short-links";
import type { CodeUsage, QrCodeListItem } from "./qr-codes";

/**
 * Sample data the codes skeletons render their pages from (the codes list's
 * and one code's loading.tsx). Never shown, only measured, so it only has
 * to look like a workspace in use: typical titles and short links, scans of
 * typical widths, the usual number of rows (the docs' Harbor Lane Coffee
 * workspace, as Home's skeleton). Destinations are on hosts without a dot,
 * so a skeleton's rows ask no site for its icon.
 */

const CREATED = new Date("2026-11-02T09:30:00Z");

/** A saved code as the list reads it: active, no folder, no tags. */
export function sampleCode(
  n: number,
  title: string,
  scans: number,
  path = "menu",
): QrCodeListItem {
  const slug = `Ab3dE${n}f`;
  return {
    id: `sample-${n}`,
    slug,
    shortLink: `${SHORT_LINK_BASE}/q/${slug}`,
    defaultShortLink: `${SHORT_LINK_BASE}/q/${slug}`,
    domain: null,
    destinationUrl: `https://harborlanecoffee/${path}`,
    kind: "redirect",
    pageId: null,
    title,
    contentType: "url",
    style: null,
    status: "active",
    scanCount: scans,
    lastScannedAt: CREATED,
    archivedAt: null,
    createdAt: CREATED,
    updatedAt: CREATED,
    organizationId: "sample",
    createdBy: "sample",
    folderId: null,
    isFavorite: false,
    notes: null,
    pausedAt: null,
    deletedAt: null,
    tags: [],
  };
}

/** Ten rows, the codes list's usual page in a workspace in use. */
export const SAMPLE_CODES: QrCodeListItem[] = [
  sampleCode(1, "Table menu", 1284, "menu"),
  sampleCode(2, "Window poster", 569, "spring-blend"),
  sampleCode(3, "Loyalty card", 342, "loyalty"),
  sampleCode(4, "Latte art night tickets", 128, "events/latte-art-night"),
  sampleCode(5, "Delivery bag sticker", 97, "delivery"),
  sampleCode(6, "Opening week flyer", 85, "opening-week"),
  sampleCode(7, "Feedback card", 63, "feedback"),
  sampleCode(8, "Holiday menu", 40, "holiday-menu"),
  sampleCode(9, "Newsletter sign-up", 31, "newsletter"),
  sampleCode(10, "Catering enquiries", 12, "catering"),
];

/** Each row's last 7 days, for the scans pills' sparklines. */
export const SAMPLE_SPARKLINES: Record<string, number[]> = Object.fromEntries(
  SAMPLE_CODES.map((code, index) => [
    code.id,
    [3, 5, 2, 6, 4, 7, 5].map((value) => value + (index % 3)),
  ]),
);

const PRO = getPlanLimits("pro");

/** A paid workspace in use (Home's skeleton draws the same one). */
export const SAMPLE_USAGE: CodeUsage = {
  plan: "pro",
  limit: null,
  inviteBonus: 0,
  unlimitedPlan: "pro",
  used: 12,
  retentionDays: PRO.analyticsRetentionDays,
  bulkApi: PRO.bulkApi,
  customSlugs: PRO.customSlugs,
};
