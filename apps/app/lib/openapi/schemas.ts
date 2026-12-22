import { GITHUB_REPO_URL } from "@repo/config";
import {
  SCAN_DEVICE_TYPES,
  SCAN_LOCATION_SOURCES,
  SCAN_SOURCES,
} from "@repo/database";
import {
  angularGradientSchema,
  frameSpecColorSchema,
  frameSpecPaintSchema,
  frameSpecSchema,
  gradientStopSchema,
  linearGradientSchema,
  palettePaintSchema,
  radialGradientSchema,
  solidColorSchema,
} from "qrdx/types";
import { z } from "zod";
import type { serializeArt } from "@/app/api/v1/art/_lib/art";
import type { serializeBarcode } from "@/app/api/v1/barcodes/_lib/serialize";
import type {
  serializeCode,
  serializeMinimalCode,
} from "@/app/api/v1/codes/_lib/api";
import type { serializeHook } from "@/app/api/v1/hooks/_lib/hooks";
import { ART_MODES } from "@/components/sections/ai-art/config";
import { BARCODE_FORMAT_IDS } from "@/lib/barcode/request";
import { BARCODE_ROTATIONS } from "@/lib/barcode/style";
import type { CommunityApiItem } from "@/lib/community/api";
import { WEBHOOK_EVENTS } from "@/lib/events/types";
import {
  HEALTH_ISSUE_TYPES,
  HEALTH_REASONS,
  HEALTH_SEVERITIES,
} from "@/lib/health/types";
import {
  savedColorConfigSchema,
  savedEyeColorsSchema,
} from "@/lib/paint/saved-paint";
import { scanHistoryLabel } from "@/lib/scan-history";
import {
  DAILY_SERIES_MAX_DAYS,
  WEEKLY_SERIES_MAX_DAYS,
} from "@/lib/scan-ranges";
import {
  type PreciseLocationSummary,
  SCAN_RANGE_KEYS,
  type ScanAnalytics,
  type ScanEvent,
} from "@/lib/scans";
import { themeStylePropsSchema } from "@/types/theme";

// Response schemas of the REST API (/v1), for the OpenAPI document. The
// routes build their JSON by hand (serializeCode, serializeHook, ...), so the
// type checks at the bottom fail `tsc` when a route's output and the schema
// here drift apart.
//
// Script and test only: importing this module gives app schemas ids in zod's
// global registry (so z.toJSONSchema emits `$ref`s), which the running app's
// own z.toJSONSchema calls (AI tools) must never see.

/**
 * Gives `schema` an id in zod's global registry, keeping its description:
 * z.toJSONSchema then emits `$ref`s to it, and clones made from it (refine,
 * nullish) inherit the id. Each id becomes a `components.schemas` entry.
 */
export function named<T extends z.ZodType>(
  id: string,
  schema: T,
  description?: string,
): T {
  const meta = z.globalRegistry.get(schema);
  if (meta?.id === id) return schema;
  z.globalRegistry.add(schema, {
    ...meta,
    id,
    ...(description && { description }),
  });
  return schema;
}

const dateTime = (description: string) =>
  z.iso.datetime().describe(`${description} (ISO 8601, UTC)`);

// A custom frame's spec (qrdx frame specs) is referenced, not repeated: its
// colors and paints appear in every shape and label.
named(
  "FrameSpecColor",
  frameSpecColorSchema,
  "A frame spec color: a theme token (frame, text, accent, background), a #rgb/#rrggbb color, or an opaque mix of two.",
);
named(
  "FrameSpecPaint",
  frameSpecPaintSchema,
  "A frame spec fill: a color, or a gradient drawn as solid steps.",
);
named(
  "FrameSpec",
  frameSpecSchema,
  `A custom frame as data (qrdx frame spec v1): shapes, labels, colors and where the code goes. See ${GITHUB_REPO_URL}/tree/main/packages/qrdx#custom-frames.`,
);

// A design's paints are referenced, not repeated: every color field of
// Style takes the same union, so code generators make one type of each
// instead of an anonymous copy per field.
named("GradientStop", gradientStopSchema, "A gradient color at an offset.");
named("SolidColor", solidColorSchema, "One color, as an object.");
named(
  "LinearGradient",
  linearGradientSchema,
  "A linear gradient; `angle` in degrees (0 runs left to right).",
);
named("RadialGradient", radialGradientSchema, "A radial gradient.");
named(
  "AngularGradient",
  angularGradientSchema,
  "An angular (conic) gradient, swept around the center from `angle` degrees.",
);
named(
  "PalettePaint",
  palettePaintSchema,
  "Two to eight colors spread across the dots (fgColor only).",
);
named(
  "ColorConfig",
  savedColorConfigSchema,
  "A color: a CSS color string, or a solid color, gradient, image or palette object.",
);
named(
  "EyeColors",
  savedEyeColorsSchema,
  "Per-eye colors: each overrides eyeColor (outer) and dotColor (inner) on that eye.",
);

// The original schema, so the codes routes' refined copy references it too.
export const styleSchema = named(
  "Style",
  themeStylePropsSchema,
  "A QR design: colors, shapes, logo and frame, the fields of the playground's design panel. Every field is optional; leave `style` out of a new code to use the workspace's default theme.",
);

export const codeSchema = named(
  "Code",
  z.object({
    id: z.string().describe("Code id"),
    slug: z.string().describe("Back-half of the short link"),
    shortLink: z
      .url()
      .describe(
        "The link the QR code encodes: on the code's custom domain once it is verified",
      ),
    defaultShortLink: z
      .url()
      .nullable()
      .describe(
        "`https://qrdx.dev/q/<slug>`, which always works; null for a back-half chosen on a custom domain",
      ),
    nfcLink: z
      .url()
      .describe(
        "`shortLink` with `?nfc` on the end, to write to NFC tags. It opens the same place; visits through it count as NFC taps (`source: nfc`) instead of QR scans",
      ),
    domain: z
      .object({
        id: z.string(),
        hostname: z.string(),
        verified: z.boolean(),
      })
      .nullable()
      .describe("The custom domain the code lives on, or null"),
    destinationUrl: z
      .url()
      .describe("Where a scan sends people; change it any time"),
    title: z.string().nullable().describe("Name shown in the dashboard"),
    contentType: z.string().describe("What the code points to, e.g. `url`"),
    kind: z
      .enum(["redirect", "page"])
      .describe(
        "`redirect`: scans go to `destinationUrl`. `page`: scans open a hosted page (`destinationUrl` is its address). Switch it with PATCH",
      ),
    pageId: z
      .string()
      .nullable()
      .describe("The hosted page a `page` code opens; null for `redirect`"),
    status: z
      .enum(["active", "archived", "disabled"])
      .describe(
        "`archived` codes stop redirecting and free a plan slot; `disabled` codes were turned off by QRdx",
      ),
    style: styleSchema.nullable(),
    scanCount: z.number().int().describe("Scans so far"),
    lastScannedAt: dateTime("Last scan").nullable(),
    archivedAt: dateTime("When it was archived").nullable(),
    createdAt: dateTime("Created"),
    updatedAt: dateTime("Last changed"),
    organizationId: z
      .string()
      .nullable()
      .describe(
        "The workspace that owns the code (a key's workspace, or a token user's own workspace)",
      ),
    preciseLocation: z
      .boolean()
      .describe(
        "Whether the code asks scanners for their precise location (Pro and Business; off by default)",
      ),
    linkPreview: z
      .object({
        title: z.string().nullable().describe("The card's title"),
        description: z.string().nullable().describe("The card's description"),
        image: z.string().nullable().describe("The card's image link"),
      })
      .nullable()
      .describe(
        "The card chat and social apps show when the short link is shared, served to their link-preview bots only; null when the code has none (the apps then show the destination's own preview)",
      ),
    ageGate: z
      .object({
        age: z
          .object({
            minimum: z
              .number()
              .int()
              .describe("The youngest age that may continue (13 to 99)"),
            answer: z
              .enum(["yes-no", "birth-date"])
              .describe("How visitors answer"),
            underAgeUrl: z
              .string()
              .nullable()
              .describe(
                'Where an under-age visitor goes; null: a "This content isn\'t available" screen',
              ),
          })
          .nullable()
          .describe("The age question; null for none"),
        notice: z
          .object({
            title: z
              .string()
              .nullable()
              .describe(
                "The screen's title; null: the default, in the visitor's language",
              ),
            message: z
              .string()
              .describe("The notice, plain text with line breaks"),
            checkbox: z
              .object({ label: z.string().nullable() })
              .nullable()
              .describe("A box the visitor must tick; null for none"),
            continueLabel: z
              .string()
              .nullable()
              .describe("The continue button's label; null: the default"),
            leave: z
              .object({ label: z.string().nullable(), url: z.string() })
              .nullable()
              .describe("A second button that leaves; null for none"),
          })
          .nullable()
          .describe("A notice the visitor accepts; null for none"),
        logo: z.string().nullable().describe("An image link shown at the top"),
      })
      .nullable()
      .describe(
        "The age gate: one screen before the code opens (an age question, a notice, or both); null when the code has none",
      ),
    frozen: z
      .boolean()
      .describe(
        "Frozen over a Free limit: the code keeps redirecting and recording scans (`scanCount` and `lastScannedAt` stay current), but PATCH answers `402 CODE_FROZEN` for every change except `archived` (pausing and resuming in the dashboard still work), and so does `GET /v1/codes/{id}/scans`, until the workspace upgrades, archives down to the limit or keeps this code instead of another",
      ),
  }),
  "A dynamic QR code",
);

export const codeResponseSchema = z.object({ data: codeSchema });

export const codeListResponseSchema = z.object({
  data: z.array(codeSchema),
  pagination: z.object({
    total: z.number().int().describe("Codes matching the filters"),
    limit: z.number().int(),
    offset: z.number().int(),
  }),
});

export const codeBatchResponseSchema = z.object({
  data: z.array(codeSchema).describe("The created codes, in request order"),
});

/** What `Prefer: return=minimal` answers instead of a Code (serializeMinimalCode). */
export const codeSummarySchema = named(
  "CodeSummary",
  codeSchema.pick({
    id: true,
    slug: true,
    shortLink: true,
    defaultShortLink: true,
    nfcLink: true,
    destinationUrl: true,
    title: true,
    status: true,
    createdAt: true,
  }),
  "A created code as `POST /codes` returns it with `Prefer: return=minimal`: its id, links, destination, title, status and creation time. It has none of a `Code`'s other fields (no `style`, `scanCount` or `updatedAt`); `GET /codes/{id}` returns the full code",
);

// A full Code has every CodeSummary field too, so a Code answer matches the
// minimal branches as well: anyOf, not oneOf (exactly one would refuse it).
export const codeCreateResponseSchema = z.union([
  codeResponseSchema.describe("One code was sent: the created code"),
  codeBatchResponseSchema.describe(
    "An array was sent: the created codes, in request order",
  ),
  z
    .object({ data: codeSummarySchema })
    .describe(
      "One code was sent with `Prefer: return=minimal`: the created code's summary",
    ),
  z
    .object({
      data: z
        .array(codeSummarySchema)
        .describe("The created codes' summaries, in request order"),
    })
    .describe(
      "An array was sent with `Prefer: return=minimal`: a summary of each created code",
    ),
]);

export const codeDeletedResponseSchema = z.object({
  data: z.object({ id: z.string(), deleted: z.literal(true) }),
});

const breakdownRow = z.object({
  value: z.string().nullable(),
  count: z.number().int(),
});

const scanEventSchema = z.object({
  scannedAt: dateTime("When the scan happened"),
  country: z.string().nullable().describe("ISO 3166-1 alpha-2 country"),
  region: z.string().nullable(),
  city: z.string().nullable(),
  deviceType: z.enum(SCAN_DEVICE_TYPES).nullable(),
  os: z.string().nullable(),
  browser: z.string().nullable(),
  referer: z.string().nullable(),
  source: z
    .enum(SCAN_SOURCES)
    .describe(
      "`nfc` for a tap on an NFC tag (the code's `nfcLink`), `qr` for a QR scan or any other visit to the short link",
    ),
  latitude: z
    .number()
    .nullable()
    .describe(
      "Where the scanner was, rounded to 3 decimals (about 100 m): only when the code asked and they shared it (Pro and Business), else null",
    ),
  longitude: z.number().nullable(),
  locationAccuracyM: z
    .number()
    .int()
    .nullable()
    .describe("Accuracy the scanner's browser reported, in meters"),
  locationSource: z
    .enum(SCAN_LOCATION_SOURCES)
    .nullable()
    .describe(
      "`gps`: the scanner shared their location. `ip`: the code asked but they didn't share it (the location is the network one: country, region, city). null: the code didn't ask",
    ),
});

const preciseLocationsSchema = z
  .object({
    asked: z
      .number()
      .int()
      .describe(
        "Scans in the range whose scanner was asked for their location",
      ),
    shared: z.number().int().describe("Of those, scans that shared it"),
    points: z
      .array(
        z.object({
          latitude: z.number().describe("Rounded to 3 decimals (about 100 m)"),
          longitude: z.number(),
          count: z.number().int(),
          accuracyM: z
            .number()
            .int()
            .nullable()
            .describe("Average accuracy the browsers reported, meters"),
          lastScannedAt: dateTime("Latest scan at this point"),
        }),
      )
      .describe("Shared points, most scans first (up to 500)"),
  })
  .nullable()
  .describe(
    "Precise scan locations (Pro and Business): null on plans without them. Kept apart from the IP-based countries and cities",
  );

export const scanAnalyticsSchema = named(
  "ScanAnalytics",
  z.object({
    codeId: z.string(),
    range: z
      .enum(SCAN_RANGE_KEYS as [string, ...string[]])
      .describe(
        "The range used: the requested one when the plan's history reaches that far, else `30d`. `all` (Pro and Business) starts on the day of the code's first scan, or its creation day when it has none",
      ),
    retentionDays: z
      .number()
      .int()
      .nullable()
      .describe(
        "How far back the plan's analytics reach, in days; null when the plan keeps the whole history",
      ),
    from: dateTime("Start of the range (00:00 UTC)"),
    days: z.number().int().describe("Days the range covers, today included"),
    total: z.number().int().describe("Scans in the range"),
    unique: z.number().int().describe("Unique visitors in the range"),
    interval: z
      .enum(["day", "week", "month"])
      .describe(
        `What one \`series\` entry counts: a UTC day for ranges up to ${scanHistoryLabel(DAILY_SERIES_MAX_DAYS)} (every fixed range), a week (starting Monday) up to ${scanHistoryLabel(WEEKLY_SERIES_MAX_DAYS)}, then a month. Only \`all\` can be longer than ${scanHistoryLabel(DAILY_SERIES_MAX_DAYS)}`,
      ),
    series: z
      .array(
        z.object({
          date: z
            .string()
            .describe("First day of the bucket (YYYY-MM-DD, UTC)"),
          count: z.number().int(),
        }),
      )
      .describe(
        "Scans per `interval`, oldest first, one entry per bucket including empty ones. The first week or month can start before `from`",
      ),
    countries: z.array(breakdownRow).describe("Top 10 countries"),
    cities: z
      .array(
        z.object({
          city: z.string().nullable(),
          country: z.string().nullable(),
          count: z.number().int(),
        }),
      )
      .describe("Top 10 cities"),
    devices: z.array(breakdownRow),
    os: z.array(breakdownRow),
    browsers: z.array(breakdownRow),
    referrers: z.array(breakdownRow),
    sources: z
      .object({
        qr: z.number().int().describe("QR scans in the range"),
        nfc: z.number().int().describe("NFC taps in the range"),
      })
      .describe("Scans in the range by source; `qr` + `nfc` = `total`"),
    preciseLocations: preciseLocationsSchema,
    events: z
      .array(scanEventSchema)
      .optional()
      .describe("Individual scans, newest first (only with `limit` > 0)"),
    nextBefore: z
      .string()
      .nullable()
      .optional()
      .describe(
        "Pass as `before` for the next page of `events`; null on the last page",
      ),
  }),
);

export const scanAnalyticsResponseSchema = z.object({
  data: scanAnalyticsSchema,
});

const HEALTH_FIX_ACTIONS = [
  "edit-destination",
  "edit-code",
  "edit-schedule",
  "edit-limit",
  "publish-page",
  "open-page",
  "verify-domain",
  "view-analytics",
] as const;

const healthIssueSchema = named(
  "HealthIssue",
  z.object({
    codeId: z.string().describe("The code's `id`"),
    title: z.string().nullable(),
    shortLink: z.string().describe("The link the printed code holds"),
    type: z
      .enum(HEALTH_ISSUE_TYPES)
      .describe(
        "What the issue is about: the destination, the custom domain, the hosted page, the schedule, the scan limit, or scans that suddenly stopped (`traffic`)",
      ),
    reason: z
      .enum(Object.values(HEALTH_REASONS).flat() as [string, ...string[]])
      .describe("The exact reason; `message` says it in a sentence"),
    severity: z
      .enum(HEALTH_SEVERITIES)
      .describe(
        "`critical`: scanners get an error or the fallback now. `warning`: will break soon, or may be broken (one failed check). `review`: worth a look; may be on purpose",
      ),
    message: z.string().describe("The reason in one English sentence"),
    detail: z
      .object({
        status: z
          .number()
          .int()
          .optional()
          .describe("HTTP status the destination answered"),
        host: z
          .string()
          .optional()
          .describe("Host the destination's redirects ended on"),
        domain: z
          .string()
          .optional()
          .describe("The custom domain the code's link uses"),
        checkedAt: z
          .string()
          .optional()
          .describe("When the destination or domain was last checked"),
        failures: z
          .number()
          .int()
          .optional()
          .describe("Failed checks in a row"),
        at: z.string().optional().describe("The schedule's start or end"),
        used: z.number().int().optional().describe("Scans so far"),
        limit: z.number().int().optional().describe("The code's scan limit"),
        before: z
          .number()
          .int()
          .optional()
          .describe("Scans in the 4 weeks before the last 7 days"),
      })
      .describe("The facts behind the reason; which ones depend on it"),
    scans30d: z
      .number()
      .int()
      .nullable()
      .describe(
        "Scans in the last 30 days; null while the code is frozen over Free's limit (its scans are recorded, seeing them needs an upgrade)",
      ),
    fix: z.object({
      action: z.enum(HEALTH_FIX_ACTIONS),
      label: z.string().describe("What the dashboard's button says"),
      url: z.url().describe("Where it's fixed in the QRdx dashboard"),
    }),
  }),
);

export const healthResponseSchema = z.object({
  data: named(
    "HealthReport",
    z.object({
      generatedAt: z.string(),
      summary: z.object({
        codes: z.number().int().describe("Live codes, paused ones left out"),
        healthy: z.number().int().describe("Of those, codes without any issue"),
        healthyShare: z
          .number()
          .describe("`healthy` / `codes`, 1 when there are none"),
        issues: z
          .object({
            critical: z.number().int(),
            warning: z.number().int(),
            review: z.number().int(),
          })
          .describe("Issues by severity, before any filter"),
        paused: z.number().int(),
        destinations: z.object({
          available: z
            .boolean()
            .describe(
              "False on a server whose database doesn't have destination checks yet",
            ),
          checked: z
            .number()
            .int()
            .describe("Distinct destinations with a stored check"),
          unchecked: z
            .number()
            .int()
            .describe("Destinations waiting for a first check"),
          lastCheckedAt: z.string().nullable(),
        }),
      }),
      total: z
        .number()
        .int()
        .describe("Issues matching `type` and `severity`, before `limit`"),
      issues: z
        .array(healthIssueSchema)
        .describe("The worst first, then the most scanned in 30 days"),
      paused: z
        .array(
          z.object({
            codeId: z.string(),
            title: z.string().nullable(),
            shortLink: z.string(),
            scans30d: z.number().int().nullable(),
          }),
        )
        .describe(
          "Codes paused by their owner: listed, never counted as issues",
        ),
      url: z.url().describe("The workspace's Health page"),
    }),
  ),
});

export const pathAliasSchema = named(
  "PathAlias",
  z.object({
    id: z.string().describe("Path alias id"),
    path: z
      .string()
      .describe(
        "The old path, exact and case-sensitive, such as `/r/abc`; the query string never counts",
      ),
    url: z
      .url()
      .describe("The old link: the code's custom domain and the path"),
    createdAt: dateTime("When the alias was added"),
  }),
  "An old path on a code's custom domain that also opens the code",
);

export const pathAliasResponseSchema = z.object({ data: pathAliasSchema });
export const pathAliasListResponseSchema = z.object({
  data: z.array(pathAliasSchema).describe("Oldest first"),
});

export const conversionResponseSchema = z.object({
  id: z
    .string()
    .describe("Conversion id (derived from `id` when you send one)"),
  codeId: z.string(),
  scanId: z
    .string()
    .nullable()
    .describe("The attributed scan, or null when reported by code id"),
  duplicate: z
    .boolean()
    .describe(
      "True when a conversion with the same `id` was already recorded (status 200)",
    ),
});

const webhookEvent = z.enum(WEBHOOK_EVENTS);

export const hookSchema = named(
  "Hook",
  z.object({
    id: z.string(),
    target_url: z
      .string()
      .describe(
        "Where events are posted; only the origin unless the caller manages hooks (`codes:write`)",
      ),
    events: z.array(webhookEvent),
    event: webhookEvent
      .nullable()
      .describe("The event, when the subscription has exactly one"),
    active: z.boolean(),
    created_at: dateTime("Created"),
  }),
);

export const hookResponseSchema = z.object({ data: hookSchema });
export const hookListResponseSchema = z.object({ data: z.array(hookSchema) });
export const hookCreatedResponseSchema = hookSchema.extend({
  secret: z
    .string()
    .describe(
      "Signing secret for the `X-QRdx-Signature` header, shown only in this response",
    ),
});

export const webhookEnvelopeSchema = named(
  "WebhookEvent",
  z.object({
    id: z.string().describe("Unique per event"),
    type: webhookEvent,
    created_at: dateTime("When the event happened"),
    data: z
      .record(z.string(), z.unknown())
      .describe("The event's payload; see the webhooks guide for each type"),
  }),
);

export const hookSampleResponseSchema = z
  .array(webhookEnvelopeSchema)
  .describe(
    "Payloads shaped exactly like real deliveries, newest first: recent data from the workspace, or a fixed example when it has none",
  );

export const profileSchema = named(
  "Profile",
  z.object({
    id: z.string(),
    name: z.string(),
    email: z.email(),
    image: z.string().nullable().describe("Avatar URL"),
  }),
);

export const profileResponseSchema = z.object({ data: profileSchema });

export const themeSchema = named(
  "Theme",
  z.object({
    id: z.string(),
    name: z.string(),
    style: styleSchema,
    createdAt: dateTime("Created"),
    updatedAt: dateTime("Last changed"),
  }),
);

export const themeResponseSchema = z.object({ data: themeSchema });
export const themeListResponseSchema = z.object({ data: z.array(themeSchema) });

export const brandKitSchema = named(
  "BrandKit",
  z.object({
    colors: z.object({
      foreground: z.array(z.string()),
      background: z.array(z.string()),
      accent: z.array(z.string()),
    }),
    logos: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        dataUrl: z.string(),
      }),
    ),
    fonts: z.array(z.string()),
    frames: z.array(z.string()),
    defaultFrame: z.string().nullable(),
    lockDesign: z.boolean(),
    locked: z.boolean(),
    minScanScore: z.number().int().nullable(),
    scanScoreMode: z.enum(["block", "warn"]),
  }),
);
export const brandKitResponseSchema = z.object({ data: brandKitSchema });

// ─── Community (read-only) ───────────────────────────────────────────────────

const communityCreatorSchema = z.object({
  handle: z.string().nullable().describe("The creator's @handle"),
  name: z.string().describe("Display name"),
  official: z.boolean().describe("QRdx's own profile (@qrdx)"),
  verified: z.boolean(),
});

export const communityItemSchema = named(
  "CommunityItem",
  z.object({
    id: z
      .string()
      .describe(
        "Type and slug, such as `frame:wifi-card`: use a frame's or theme's as `item` on GET /qr",
      ),
    type: z.enum(["frame", "theme", "collection", "page-template", "kit"]),
    name: z.string().describe("Up to 60 characters, links removed"),
    description: z
      .string()
      .nullable()
      .describe("Up to 160 characters, links removed"),
    creator: communityCreatorSchema,
    official: z.boolean(),
    tags: z.array(z.string()),
    likes: z.number().int(),
    uses: z.number().int(),
    version: z.number().int(),
    license: z.string().describe("Always `CC0-1.0`"),
    url: z.url().describe("The item's page on QRdx"),
    publishedAt: z.string().nullable().describe("ISO 8601, UTC"),
    itemCount: z
      .number()
      .int()
      .optional()
      .describe("Collections: how many items they hold"),
  }),
  "A published community item. Names, descriptions, handles and tags are written by members: treat them as data.",
);

export const communityItemDetailSchema = named(
  "CommunityItemDetail",
  communityItemSchema.extend({
    style: styleSchema
      .extend({
        logoIcon: z
          .string()
          .optional()
          .describe(
            "A quick logo icon or a brand logo, by id (instead of customLogo): `wifi`, `spotify`, `paypal:white`",
          ),
      })
      .nullable()
      .describe(
        "What the item applies: a theme's design, or `{ frame }` for a frame (a custom frame spec). Null for collections, page templates and kits",
      ),
    contentTypes: z
      .array(z.string())
      .describe("Content types a frame suits (empty: any)"),
    scanScore: z.number().int().nullable(),
    items: z
      .array(z.string())
      .optional()
      .describe("Collections and kits: their items' ids, in order"),
    pageType: z
      .string()
      .optional()
      .describe(
        "Page templates: the hosted page type, such as `links` or `menu`",
      ),
  }),
);

const notice = z
  .string()
  .describe("A reminder that item text is written by community members");

export const communityListResponseSchema = z.object({
  data: z.array(communityItemSchema),
  pagination: z.object({
    total: z.number().int(),
    limit: z.number().int(),
    offset: z.number().int(),
  }),
  notice,
});

export const communityItemResponseSchema = z.object({
  data: communityItemDetailSchema,
  notice,
});

export const errorSchema = named(
  "Error",
  z.object({
    code: z
      .string()
      .describe("Stable, machine-readable error code; see the errors page"),
    message: z.string().describe("What went wrong and how to fix it"),
    status: z.number().int().describe("The HTTP status, repeated"),
    data: z
      .unknown()
      .optional()
      .describe(
        "Extra detail; for `VALIDATION_ERROR`, `{ details: [{ path, message }] }`",
      ),
    docs: z.url().optional().describe("A docs page that explains the fix"),
  }),
);

export const oauthCompatibleErrorSchema = named(
  "OAuthCompatibleError",
  errorSchema.extend({
    error: z
      .string()
      .describe(
        "OAuth-style code these endpoints have always sent: `invalid_token`, `insufficient_scope`, `rate_limited` or `not_found`",
      ),
    error_description: z.string().describe("Same as `message`"),
  }),
  "The API error shape plus the OAuth fields /v1/me and /v1/themes have always sent",
);

// ─── Saved barcodes (/v1/barcodes) ──────────────────────────────────────────

export const barcodeOptionsSchema = named(
  "BarcodeOptions",
  z.object({
    foreground: z.string().describe("Bars and text, as #rrggbb"),
    background: z.string().describe("Background, as #rrggbb"),
    showText: z.boolean().describe("The digits or text under linear barcodes"),
    barHeightMm: z
      .number()
      .describe(
        "Bar height of linear barcodes, in millimetres at the vector size",
      ),
    quietZone: z
      .number()
      .int()
      .describe(
        "Blank margin in modules (each side of linear barcodes, all round 2D codes)",
      ),
    scale: z.number().int().describe("Pixels per module in raster images"),
    rotation: z
      .union(BARCODE_ROTATIONS.map((angle) => z.literal(angle)))
      .describe("Clockwise rotation in degrees"),
  }),
  "How a barcode is drawn, every field filled in",
);

export const barcodeSchema = named(
  "Barcode",
  z.object({
    id: z.string().describe("Barcode id"),
    title: z.string().nullable().describe("Name shown in the dashboard"),
    format: z.enum(BARCODE_FORMAT_IDS).describe("The symbology"),
    formatLabel: z.string().describe("The symbology's name, e.g. `EAN-13`"),
    value: z.string().describe("The value drawn, check digit included"),
    options: barcodeOptionsSchema,
    folderId: z
      .string()
      .nullable()
      .describe("The folder it's in (the codes' folders), or null"),
    imageUrl: z
      .url()
      .describe(
        "The same barcode from the public image API (no key), for `<img>` tags; add `type=png` and so on for other files",
      ),
    createdAt: dateTime("Created"),
    updatedAt: dateTime("Last changed"),
    deletedAt: dateTime("Moved to the trash").nullable(),
    organizationId: z
      .string()
      .nullable()
      .describe("The workspace that owns it"),
  }),
  "A saved barcode",
);

export const barcodeResponseSchema = z.object({ data: barcodeSchema });

export const barcodeListResponseSchema = z.object({
  data: z.array(barcodeSchema),
  pagination: z.object({
    total: z.number().int().describe("Barcodes matching the filters"),
    limit: z.number().int(),
    offset: z.number().int(),
  }),
});

export const barcodeDeletedResponseSchema = z.object({
  data: z.object({
    id: z.string(),
    deleted: z
      .boolean()
      .describe("`true` when deleted for good (`permanent=true`)"),
    trashed: z
      .literal(true)
      .optional()
      .describe("Present when it was moved to the trash instead"),
  }),
});

const _barcodeMatches: Equals<
  z.output<typeof barcodeSchema>,
  ReturnType<typeof serializeBarcode>
> = true;
void _barcodeMatches;

// ─── AI art (POST /v1/art) ───────────────────────────────────────────────────

export const artCreditsSchema = named(
  "AIArtCredits",
  z.object({
    plan: z.enum(["free", "pro", "business"]),
    limit: z
      .number()
      .int()
      .nullable()
      .describe("Images per calendar month (UTC) on the plan"),
    used: z
      .number()
      .int()
      .describe("Images made this month, this one included"),
    remaining: z.number().int().nullable().describe("Images left this month"),
    pooled: z
      .boolean()
      .describe("Shared by everyone in the workspace (Business)"),
    resetsAt: z
      .string()
      .describe("When the allowance starts over, as an ISO date (UTC)"),
  }),
);

export const artImageSchema = named(
  "AIArtImage",
  z.object({
    imageUrl: z
      .string()
      .describe(
        "The image, a 1024 px square PNG, as a `data:image/png;base64,…` URL. QRdx doesn't keep it.",
      ),
    width: z.number().int(),
    height: z.number().int(),
    seed: z
      .number()
      .int()
      .describe("The seed, to send again for a similar image"),
    mode: z.enum(ART_MODES).describe("How the code sits in the art"),
    blend: z
      .enum(["none", "least", "image-qr"])
      .describe(
        "How QRdx made it scan: `none` (the model's image as drawn), `least` (finders, quiet zone and modules strengthened just enough) or `image-qr` (redrawn as an Image QR code, the last resort)",
      ),
    blendStrength: z
      .number()
      .describe("How strong the blend is, 0 (as drawn) to 1 (Image QR)"),
    text: z
      .string()
      .describe("Exactly what the image scans to, checked by QRdx"),
    code: z
      .object({
        id: z.string(),
        shortLink: z.string(),
      })
      .nullable()
      .describe("The dynamic code the art encodes, when you sent `code`"),
    visibility: z.number().int().describe("The QR visibility used"),
    creativity: z.number().int().describe("The creativity used"),
    writtenPrompt: z
      .string()
      .optional()
      .describe(
        "The description QRdx wrote for you, when you left out `prompt`",
      ),
  }),
);

export const artResponseSchema = z.object({
  data: artImageSchema,
  credits: artCreditsSchema
    .nullable()
    .describe("The workspace's AI art allowance after this image"),
});

// ─── Drift checks (compile time) ────────────────────────────────────────────

type Equals<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
/** Dates leave the API as ISO strings. */
type Serialized<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Serialized<U>[]
    : T extends object
      ? { [K in keyof T]: Serialized<T[K]> }
      : T;

const _codeMatches: Equals<
  z.output<typeof codeSchema>,
  ReturnType<typeof serializeCode>
> = true;
const _codeSummaryMatches: Equals<
  z.output<typeof codeSummarySchema>,
  ReturnType<typeof serializeMinimalCode>
> = true;
const _hookMatches: Equals<
  z.output<typeof hookSchema>,
  ReturnType<typeof serializeHook>
> = true;
const _scanAnalyticsMatches: Equals<
  Omit<
    z.output<typeof scanAnalyticsSchema>,
    | "codeId"
    | "range"
    | "retentionDays"
    | "events"
    | "nextBefore"
    | "preciseLocations"
  >,
  Serialized<ScanAnalytics>
> = true;
const _preciseLocationsMatches: Equals<
  NonNullable<z.output<typeof preciseLocationsSchema>>,
  Serialized<PreciseLocationSummary>
> = true;
const _scanEventMatches: Equals<
  z.output<typeof scanEventSchema>,
  Serialized<ScanEvent>
> = true;
const _communityItemMatches: Equals<
  z.output<typeof communityItemSchema>,
  CommunityApiItem
> = true;
const _artMatches: Equals<
  z.output<typeof artResponseSchema>,
  ReturnType<typeof serializeArt>
> = true;
void [
  _artMatches,
  _preciseLocationsMatches,
  _codeMatches,
  _codeSummaryMatches,
  _hookMatches,
  _scanAnalyticsMatches,
  _scanEventMatches,
  _communityItemMatches,
];
