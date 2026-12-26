// Product counts quoted in copy (docs, compare pages, the blog, llms.txt, the
// FAQ), read from the engine's catalogue so they can't drift from what the
// playground offers, and the AI art model's name, read from the model map.
// Content files write a token instead of a number or name:
//
//   MDX body:     There are {facts.bodyPatterns} body patterns.
//   frontmatter:  description: "{facts.bodyPatterns} body patterns, …"
//
// lib/remark-product-facts.ts and the content schemas in source.config.ts swap
// in the number at build time, so the rendered page, its Markdown copy and the
// search index all show it. tests/lib/product-facts.test.ts fails when a
// hard-coded count comes back.
//
// Apps that can't import this one (the docs site) read these values through
// @repo/config/facts, from a snapshot (packages/config/facts.generated.json)
// that `bun run --filter app facts:snapshot` writes right before they build.
// It isn't committed, so there's nothing to refresh by hand.
//
// Keep this module light (no React, no "server-only"): source.config.ts and
// client-side config import it.
//
// The catalogues come from the engine's source, not "qrdx/types": that export
// points at dist/, which doesn't exist yet when `bun install` runs the docs
// postinstall (fumadocs-mdx loads source.config.ts, which imports this file),
// so CI and Vercel failed at install. These files only depend on zod.

import {
  DESIGN_QR_REQUESTS_PER_MINUTE,
  MAX_BULK_TOOL_ROWS,
  MAX_BULK_TOOL_ROWS_SIGNED_OUT,
  MAX_CODES_PER_REQUEST,
  MAX_IMPORT_ROWS,
  MCP_REQUESTS_PER_MINUTE,
  NEW_PAID_ACCOUNT_CODES_PER_HOUR,
  PRO_PREVIEW_DAYS,
  PRO_TRIAL_REMINDER_DAYS,
  QR_IMAGE_REQUESTS_PER_MINUTE,
} from "@repo/config";
import { TRANSLATED_LOCALES } from "@repo/i18n/config";
import { formatCount } from "@/lib/format-count";
import {
  OFFICIAL_FRAME_COUNT,
  OFFICIAL_FRAME_COUNTS,
} from "../../../packages/qrdx/src/frames/catalogue/counts";
import {
  PRINT_3D_DEFAULTS,
  PRINT_3D_LIMITS,
  PRINT_3D_MIN_MODULE_MM,
  PRINT_3D_MIN_QUIET_ZONE,
} from "../../../packages/qrdx/src/print-3d-limits";
import { CORNER_EYE_DOT_PATTERNS } from "../../../packages/qrdx/types/corner-dot";
import { CORNER_EYE_PATTERNS } from "../../../packages/qrdx/types/corner-eye";
import { FRAME_STYLES } from "../../../packages/qrdx/types/frame";
import { BODY_PATTERN } from "../../../packages/qrdx/types/image-pattern";
import { RELEASED_SCENES } from "../components/scene/catalog";
import { AI_ART_PRESET_COUNT } from "../components/sections/ai-art/preset-meta";
import {
  AUDIT_EXPORT_MAX_ROWS,
  AUDIT_RETENTION_DAYS,
} from "../ee/audit-log/limits";
import { CONTENT_TYPE_IDS } from "../types/content-type-ids";
import {
  AFFILIATE_COMMISSION_MONTHS,
  AFFILIATE_COMMISSION_PERCENT,
  AFFILIATE_HOLD_DAYS,
  AFFILIATE_MIN_PAYOUT_LABEL,
  AFFILIATE_TERMS_NOTICE_DAYS,
} from "./affiliates/terms";
import { ART_MODEL_LABEL } from "./ai/art-models";
import { BARCODE_FORMATS } from "./barcode/formats";
import { BRAND_LOGO_COUNT } from "./brand-logos/catalog.generated";
import { FREE_DYNAMIC_CODES, FREE_HOSTED_PAGES } from "./free-plan-limits";
import { FREEZE_EFFECTIVE_DATE_LABEL, KEPT_COOLDOWN_DAYS } from "./freeze/rule";
import {
  INVITE_BONUS_CODES,
  INVITE_MAX_INVITER_CODES,
  INVITE_MAX_REWARDED_FRIENDS,
  INVITE_QUALIFY_DAYS,
} from "./invites/terms";
import { PAGE_TYPE_IDS } from "./landing/page-type-ids";
import { PATH_ALIASES_PER_CODE } from "./path-alias-limits";
import {
  AI_ART_PER_MONTH,
  API_REQUESTS_PER_DAY,
  FILE_STORAGE_BYTES,
  FORM_RESPONSES_PER_MONTH,
  MAX_FILE_BYTES,
  PRO_TEAM_MEMBERS,
  READY_ART_ALLOWANCE,
  SCENE_GENERATE_PER_MONTH,
} from "./plan-allowances";
import {
  formatPrice,
  MONEY_BACK_DAYS,
  NONPROFIT_DISCOUNT_PERCENT,
  PRICING,
  SWITCHER_MONEY_BACK_DAYS,
} from "./pricing";
import { scanDistanceForModule } from "./print-size";
import { FREE_SCAN_HISTORY_MONTHS } from "./scan-history";
import { SCENE_DAILY_ATTEMPTS, SCENE_PROMPT_MAX } from "./scenes/config";

const MB = 1024 * 1024;

/** A plan's storage as copy writes it: "50 MB", "5 GB". */
const formatSize = (bytes: number): string =>
  bytes >= 1024 * MB ? `${bytes / (1024 * MB)} GB` : `${bytes / MB} MB`;

export const PRODUCT_FACTS = {
  /** Shapes for the data modules (`bodyPattern`). */
  bodyPatterns: BODY_PATTERN.length,
  /** Corner eye frames (`cornerEyePattern`); retired shapes aren't counted. */
  eyeShapes: CORNER_EYE_PATTERNS.length,
  /** Dots inside the corner eyes (`cornerEyeDotPattern`). */
  eyeCentres: CORNER_EYE_DOT_PATTERNS.length,
  /**
   * Every frame QRdx has: the built-in frames plus the official frame
   * library. Both are frame specs; the built-in ones live in qrdx
   * BUILT_IN_FRAMES, not in OFFICIAL_FRAMES, so none is counted twice.
   */
  frames:
    FRAME_STYLES.filter((style) => style !== "none").length +
    OFFICIAL_FRAME_COUNT,
  /**
   * Built-in frames (qrdx BUILT_IN_FRAMES): one frame spec per
   * `frame.style` name, which designs keep naming them by. `none` isn't a
   * frame.
   */
  frameStyles: FRAME_STYLES.filter((style) => style !== "none").length,
  /** Official frames (frame specs in qrdx OFFICIAL_FRAMES). */
  officialFrames: OFFICIAL_FRAME_COUNT,
  /** Official frames for holidays and seasons. */
  seasonalFrames:
    OFFICIAL_FRAME_COUNTS.holidays + OFFICIAL_FRAME_COUNTS.seasons,
  /** The AI art model as copy names it ("OpenAI's GPT Image 2"), from lib/ai/models.ts. */
  artModel: ART_MODEL_LABEL,
  // AI art style presets (components/sections/ai-art/preset-meta.ts, checked
  // against the catalogue in presets.ts).
  /** AI art style presets in the picker. */
  aiArtStyles: AI_ART_PRESET_COUNT,
  /** Days the workspace audit log keeps a row (ee/audit-log/limits.ts). */
  auditLogRetentionDays: AUDIT_RETENTION_DAYS,
  /** Rows in one audit log CSV export, as copy writes it ("50,000"). */
  auditLogExportRows: AUDIT_EXPORT_MAX_ROWS.toLocaleString("en-US"),
  /** Symbologies /barcode-generator draws (lib/barcode/formats.ts). */
  barcodeFormats: BARCODE_FORMATS.length,
  /** Hosted page types in the New code picker (lib/landing/page-type-ids.ts). */
  hostedPageTypes: PAGE_TYPE_IDS.length,
  /** Static content types in the playground's picker (types/content-type-ids.ts). */
  contentTypes: CONTENT_TYPE_IDS.length,
  /** Brands in the logo gallery (Simple Icons), as copy writes it ("3,467"). */
  brandLogos: BRAND_LOGO_COUNT.toLocaleString("en-US"),
  /** Languages the site has besides English (packages/i18n/config.ts), reviewed or not. */
  translatedLanguages: TRANSLATED_LOCALES.length,
  // The affiliate program's terms (lib/affiliates/terms.ts), for the legal
  // and help pages; the code reads the same constants.
  /** The commission, as copy writes it: "30" (followed by "%"). */
  affiliateCommissionPercent: AFFILIATE_COMMISSION_PERCENT,
  /** Months of a customer's payments that earn: "12". */
  affiliateCommissionMonths: AFFILIATE_COMMISSION_MONTHS,
  /** Days each commission waits: "30". */
  affiliateHoldDays: AFFILIATE_HOLD_DAYS,
  /** One minimum across currencies: "US$25" */
  affiliateMinPayoutUsd: AFFILIATE_MIN_PAYOUT_LABEL,
  /** Days of notice before the affiliate terms change: "30". */
  affiliateTermsNoticeDays: AFFILIATE_TERMS_NOTICE_DAYS,
  // Invite rewards (lib/invites/terms.ts), for the legal and help pages; the
  // limit check and the reward read the same constants.
  /** Dynamic codes each side gets when a friend's invite counts: "5". */
  inviteBonusCodes: INVITE_BONUS_CODES,
  /** Friends one person can be rewarded for: "10". */
  inviteMaxFriends: INVITE_MAX_REWARDED_FRIENDS,
  /** The most codes invites can earn an inviter: "50". */
  inviteMaxCodes: INVITE_MAX_INVITER_CODES,
  /** Days after signing up in which the friend's first dynamic code counts: "30". */
  inviteQualifyDays: INVITE_QUALIFY_DAYS,
  // Large batches (@repo/config limits.ts), as copy writes them ("1,000").
  /** Dynamic codes in one POST /v1/codes request. */
  apiBatchCodes: formatCount(MAX_CODES_PER_REQUEST),
  /** Rows in one dashboard CSV import. */
  importRows: formatCount(MAX_IMPORT_ROWS),
  /** Rows in one file of the free bulk tool. */
  bulkToolRows: formatCount(MAX_BULK_TOOL_ROWS),
  /** Rows the bulk tool runs per file without an account. */
  bulkToolRowsSignedOut: formatCount(MAX_BULK_TOOL_ROWS_SIGNED_OUT),
  /** Codes an hour a new account may create in a paid workspace. */
  newPaidAccountHourlyCodes: formatCount(NEW_PAID_ACCOUNT_CODES_PER_HOUR),
  // Keyless endpoints' per-IP limits (@repo/config limits.ts).
  /** Image API (GET /v1/qr) requests a minute per IP address. */
  imageApiPerMinute: QR_IMAGE_REQUESTS_PER_MINUTE,
  /** MCP server requests a minute per IP address. */
  mcpPerMinute: MCP_REQUESTS_PER_MINUTE,
  /** design_qr calls a minute per IP address. */
  designQrPerMinute: DESIGN_QR_REQUESTS_PER_MINUTE,
  // Pricing offers (lib/pricing.ts), for the refund policy, help and compare pages.
  /** Days to ask for a full refund of the first payment for a paid plan: "30". */
  moneyBackDays: MONEY_BACK_DAYS,
  /** The same window for customers moving from another QR code provider: "60". */
  switcherMoneyBackDays: SWITCHER_MONEY_BACK_DAYS,
  /** The non-profit discount, as copy writes it: "50" (followed by "%"). */
  nonprofitDiscountPercent: NONPROFIT_DISCOUNT_PERCENT,
  /**
   * The day from which a workspace that moves to Free over its code limit
   * keeps only that many codes editable with analytics (lib/freeze/rule.ts):
   * "15 December 2026", for the guarantee, help and legal pages.
   */
  freezeFromDate: FREEZE_EFFECTIVE_DATE_LABEL,
  /** Days a code that left the kept set can't be kept again: "7". */
  keptCooldownDays: KEPT_COOLDOWN_DAYS,
  /**
   * Days Pro's free trial lasts (@repo/config), and the no-card Pro
   * preview offered at the dynamic-code limit: "14".
   */
  proPreviewDays: PRO_PREVIEW_DAYS,
  /** Days before a Pro trial ends that Polar emails the reminder: "3". */
  proTrialReminderDays: PRO_TRIAL_REMINDER_DAYS,
  // List prices (lib/pricing.ts) with their currency sign, for compare pages,
  // posts and the plans docs: "Pro ({facts.proMonthlyPrice}/mo or
  // {facts.proYearlyPrice}/yr)". The pricing page and checkout read PRICING.
  /** Pro, a month, in US dollars: "$7". */
  proMonthlyPrice: formatPrice(PRICING.pro.month.amounts.USD, "USD"),
  /** Pro, a year, in US dollars: "$69". */
  proYearlyPrice: formatPrice(PRICING.pro.year.amounts.USD, "USD"),
  /** Business, a month, in US dollars: "$22". */
  businessMonthlyPrice: formatPrice(PRICING.business.month.amounts.USD, "USD"),
  /** Business, a year, in US dollars: "$169". */
  businessYearlyPrice: formatPrice(PRICING.business.year.amounts.USD, "USD"),
  /** Pro, a month, in rupees (India): "₹299". */
  proMonthlyPriceInr: formatPrice(PRICING.pro.month.amounts.INR, "INR"),
  /** Pro, a year, in rupees (India): "₹2,149". */
  proYearlyPriceInr: formatPrice(PRICING.pro.year.amounts.INR, "INR"),
  /** Business, a month, in rupees (India): "₹849". */
  businessMonthlyPriceInr: formatPrice(
    PRICING.business.month.amounts.INR,
    "INR",
  ),
  /** Business, a year, in rupees (India): "₹6,149". */
  businessYearlyPriceInr: formatPrice(PRICING.business.year.amounts.INR, "INR"),
  /** Pro, a month, in euros (EU and EEA, once EUR_PRICES is on): "€7". */
  proMonthlyPriceEur: formatPrice(PRICING.pro.month.amounts.EUR, "EUR"),
  /** Pro, a year, in euros: "€69". */
  proYearlyPriceEur: formatPrice(PRICING.pro.year.amounts.EUR, "EUR"),
  /** Business, a month, in euros: "€22". */
  businessMonthlyPriceEur: formatPrice(
    PRICING.business.month.amounts.EUR,
    "EUR",
  ),
  /** Business, a year, in euros: "€169". */
  businessYearlyPriceEur: formatPrice(PRICING.business.year.amounts.EUR, "EUR"),
  /**
   * Months of scan history Free shows (lib/scan-history.ts): "6", followed
   * by "months". Pro and Business keep all of it, which copy writes as words.
   */
  freeScanHistoryMonths: FREE_SCAN_HISTORY_MONTHS,
  /** Dynamic codes on Free (lib/free-plan-limits.ts): "3". */
  freeDynamicCodes: FREE_DYNAMIC_CODES,
  /** Hosted pages on Free (lib/free-plan-limits.ts): "1". */
  freeHostedPages: FREE_HOSTED_PAGES,
  /**
   * The noun that follows freeHostedPages in a sentence, so copy never reads
   * "1 hosted pages": "page" for one, "pages" otherwise. Write
   * `{facts.freeHostedPages} hosted {facts.freeHostedPagesNoun}`.
   */
  freeHostedPagesNoun: FREE_HOSTED_PAGES === 1 ? "page" : "pages",
  /** REST API requests a day (lib/plan-allowances.ts): "1,000", "10,000", "100,000". */
  freeApiRequestsPerDay: formatCount(API_REQUESTS_PER_DAY.free),
  proApiRequestsPerDay: formatCount(API_REQUESTS_PER_DAY.pro),
  businessApiRequestsPerDay: formatCount(API_REQUESTS_PER_DAY.business),
  /** AI art images a month (lib/plan-allowances.ts): "3", "30", "150". */
  freeAiArtPerMonth: AI_ART_PER_MONTH.free,
  proAiArtPerMonth: AI_ART_PER_MONTH.pro,
  businessAiArtPerMonth: AI_ART_PER_MONTH.business,
  /**
   * Ready-made art designs (lib/plan-allowances.ts): Free "1" in total,
   * Pro "5" and Business "20" a month.
   */
  freeReadyArt: READY_ART_ALLOWANCE.free.count,
  proReadyArtPerMonth: READY_ART_ALLOWANCE.pro.count,
  businessReadyArtPerMonth: READY_ART_ALLOWANCE.business.count,
  /** Generated 3D scenes a month (lib/plan-allowances.ts): Pro "5", Business "20". */
  proScenesGeneratedPerMonth: SCENE_GENERATE_PER_MONTH.pro,
  businessScenesGeneratedPerMonth: SCENE_GENERATE_PER_MONTH.business,
  // QR Sekai, the 3D scenes page (components/scene/catalog.ts,
  // lib/scenes/config.ts), for the docs page on 3D scenes
  /** Scenes on the page in this release (RELEASED_SCENES): "10". */
  sekaiScenes: RELEASED_SCENES.length,
  /** Longest description Generate takes, in characters: "200". */
  scenePromptMax: SCENE_PROMPT_MAX,
  /** Generate tries one person can make a UTC day, whatever comes of them: "10". */
  sceneDailyAttempts: SCENE_DAILY_ATTEMPTS,
  /** File storage per workspace (lib/plan-allowances.ts): "50 MB", "5 GB", "50 GB". */
  freeStorage: formatSize(FILE_STORAGE_BYTES.free),
  proStorage: formatSize(FILE_STORAGE_BYTES.pro),
  businessStorage: formatSize(FILE_STORAGE_BYTES.business),
  /** The largest upload (lib/plan-allowances.ts): "10 MB", "100 MB", "250 MB". */
  freeMaxFileSize: formatSize(MAX_FILE_BYTES.free),
  proMaxFileSize: formatSize(MAX_FILE_BYTES.pro),
  businessMaxFileSize: formatSize(MAX_FILE_BYTES.business),
  /** Form responses a month (lib/plan-allowances.ts): "50", "1,000", "10,000". */
  freeFormResponsesPerMonth: formatCount(FORM_RESPONSES_PER_MONTH.free),
  proFormResponsesPerMonth: formatCount(FORM_RESPONSES_PER_MONTH.pro),
  businessFormResponsesPerMonth: formatCount(FORM_RESPONSES_PER_MONTH.business),
  /** People in a Pro workspace, you included (lib/plan-allowances.ts): "3". */
  proTeamMembers: PRO_TEAM_MEMBERS,
  /** Path aliases one code can have on its custom domain (lib/path-alias-limits.ts). */
  pathAliasesPerCode: PATH_ALIASES_PER_CODE,
  // 3D print files (packages/qrdx/src/print-3d-limits.ts), for the docs page
  // on 3D printing a code
  /** A 3D print's module when no width is set, in mm: "1". */
  print3dModuleMm: PRINT_3D_MIN_MODULE_MM,
  /** Fewest modules of quiet zone a 3D print gets on each side: "2". */
  print3dQuietZone: PRINT_3D_MIN_QUIET_ZONE,
  /** How far the modules rise by default, in mm: "1". */
  print3dModuleHeightMm: PRINT_3D_DEFAULTS.moduleHeightMm,
  /** The plate's thickness by default, in mm: "2". */
  print3dBaseMm: PRINT_3D_DEFAULTS.baseMm,
  /** Widths a 3D print accepts, in mm: "10" to "1000". */
  print3dMinWidthMm: PRINT_3D_LIMITS.widthMm.min,
  print3dMaxWidthMm: PRINT_3D_LIMITS.widthMm.max,
  /** Module heights a 3D print accepts, in mm: "0.2" to "20". */
  print3dMinModuleHeightMm: PRINT_3D_LIMITS.moduleHeightMm.min,
  print3dMaxModuleHeightMm: PRINT_3D_LIMITS.moduleHeightMm.max,
  /** Plate thicknesses a 3D print accepts, in mm: "0.4" to "20". */
  print3dMinBaseMm: PRINT_3D_LIMITS.baseMm.min,
  print3dMaxBaseMm: PRINT_3D_LIMITS.baseMm.max,
  /** How far a print with the default module scans from, in cm (lib/print-size.ts): "25". */
  print3dScanCm: Math.round(scanDistanceForModule(PRINT_3D_MIN_MODULE_MM) / 10),
} as const;

export type ProductFact = keyof typeof PRODUCT_FACTS;

/** "<n> body patterns, <n> corner-eye shapes and <n> eye centers" */
export const STYLE_SUMMARY = `${PRODUCT_FACTS.bodyPatterns} body patterns, ${PRODUCT_FACTS.eyeShapes} corner-eye shapes and ${PRODUCT_FACTS.eyeCentres} eye centers`;

export function isProductFact(name: string): name is ProductFact {
  return Object.hasOwn(PRODUCT_FACTS, name);
}

/** The value of a `facts.<name>` token; a typo throws, so it fails the build. */
export function productFact(name: string): number | string {
  if (!isProductFact(name)) {
    throw new Error(
      `Unknown product fact "facts.${name}". Use one of: ${Object.keys(PRODUCT_FACTS).join(", ")} (lib/product-facts.ts).`,
    );
  }
  return PRODUCT_FACTS[name];
}

const TOKEN = /\{facts\.(\w+)\}/g;

/** Replaces each `{facts.<name>}` in `text` with its value. */
export function fillFacts(text: string): string {
  return text.replace(TOKEN, (_, name: string) => String(productFact(name)));
}

/** fillFacts over every string in a frontmatter value (objects and arrays too). */
export function fillFactsDeep<T>(value: T): T {
  if (typeof value === "string") return fillFacts(value) as T;
  if (Array.isArray(value)) return value.map(fillFactsDeep) as T;
  if (value && typeof value === "object" && value.constructor === Object) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, fillFactsDeep(item)]),
    ) as T;
  }
  return value;
}
