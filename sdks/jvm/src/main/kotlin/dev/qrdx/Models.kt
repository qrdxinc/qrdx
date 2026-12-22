package dev.qrdx

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

// What the API answers, as immutable classes (https://qrdx.dev/openapi.json).
// A field the API may leave out or send as null is nullable. Times are the
// API's ISO 8601 strings (UTC): `Instant.parse(code.createdAt)` reads one.
// Values from a fixed list (status, kind, event names…) are strings, so a
// value the API adds later doesn't break an older client; the constants in
// Constants.kt name today's values.

/** A dynamic QR code. [shortLink] is what the QR code encodes. */
@Serializable
public data class Code(
    val id: String,
    /** The short link's back-half. */
    val slug: String,
    /** The link the QR code encodes: on the code's custom domain once it is verified. */
    val shortLink: String,
    /** `https://qrdx.dev/q/<slug>`, which always works; null for a back-half chosen on a custom domain. */
    val defaultShortLink: String? = null,
    /** [shortLink] with `?nfc`, for NFC tags; visits through it count as taps (`source: nfc`). */
    val nfcLink: String,
    val domain: CodeDomain? = null,
    /** Where a scan sends people. */
    val destinationUrl: String,
    val title: String? = null,
    /** What the code points to, such as `url`. */
    val contentType: String,
    /** `redirect` or `page` ([CodeKind]). */
    val kind: String,
    /** The hosted page a `page` code opens. */
    val pageId: String? = null,
    /** `active`, `archived` or `disabled` ([CodeStatus]). */
    val status: String,
    /** Null when the code has none. */
    val style: Style? = null,
    val scanCount: Long,
    val lastScannedAt: String? = null,
    val archivedAt: String? = null,
    val createdAt: String,
    val updatedAt: String,
    val organizationId: String? = null,
    /** Whether the code asks scanners for their precise location. */
    val preciseLocation: Boolean,
    /** The card chat and social apps show when the short link is shared; null when the code has none. */
    val linkPreview: LinkPreview? = null,
    /** The screen shown before the code opens; null when it has none. */
    val ageGate: AgeGate? = null,
    /** Over a Free limit: it keeps redirecting, but changes other than `archived` answer `402 CODE_FROZEN`. */
    val frozen: Boolean,
)

/**
 * A created code as [Codes.createManyMinimal] returns it (`Prefer:
 * return=minimal`): these fields only, none of a [Code]'s design, scans or
 * other fields. [Codes.get] returns the code in full.
 */
@Serializable
public data class CodeSummary(
    val id: String,
    /** The short link's back-half. */
    val slug: String,
    /** The link the QR code encodes: on the code's custom domain once it is verified. */
    val shortLink: String,
    /** `https://qrdx.dev/q/<slug>`, which always works; null for a back-half chosen on a custom domain. */
    val defaultShortLink: String? = null,
    /** [shortLink] with `?nfc`, for NFC tags; visits through it count as taps (`source: nfc`). */
    val nfcLink: String,
    /** Where a scan sends people. */
    val destinationUrl: String,
    val title: String? = null,
    /** `active`, `archived` or `disabled` ([CodeStatus]). */
    val status: String,
    val createdAt: String,
)

/**
 * The card chat and social apps show when a code's short link is shared,
 * served to their link-preview bots only (people still go straight to the
 * destination). A field left null is left off the card. Send one with
 * [CodeInput.linkPreview] or [CodeUpdate.Builder.linkPreview].
 */
@Serializable
public data class LinkPreview
    @JvmOverloads
    constructor(
        /** Up to 70 characters. */
        val title: String? = null,
        /** Up to 200 characters. */
        val description: String? = null,
        /** A full https:// link to a public image; 1200×630 JPEG or PNG works best. */
        val image: String? = null,
    ) {
        internal fun toJson(): JsonObject =
            jsonObjectOf(
                "title" to title?.let(::JsonPrimitive),
                "description" to description?.let(::JsonPrimitive),
                "image" to image?.let(::JsonPrimitive),
            )
    }

/**
 * A screen shown before a code opens (Pro and Business): a question about the
 * visitor's age, a notice they accept, or both. Visitors answer for themselves:
 * it isn't an ID check. A gate with neither part is stored as none. Send one
 * with [CodeInput.ageGate] or [CodeUpdate.Builder.ageGate].
 */
@Serializable
public data class AgeGate
    @JvmOverloads
    constructor(
        /** The age question; null for none. */
        val age: AgeGateAge? = null,
        /** A notice the visitor accepts; null for none. */
        val notice: AgeGateNotice? = null,
        /** A full https:// link to an image shown at the top; null for none. */
        val logo: String? = null,
    ) {
        internal fun toJson(): JsonObject =
            jsonObjectOf(
                "age" to (age?.toJson() ?: JsonNull),
                "notice" to (notice?.toJson() ?: JsonNull),
                "logo" to (logo?.let(::JsonPrimitive) ?: JsonNull),
            )
    }

/** An age gate's question. */
@Serializable
public data class AgeGateAge
    @JvmOverloads
    constructor(
        /** The youngest age that may continue, 13 to 99. */
        val minimum: Int,
        /** How visitors answer: [YES_NO] (Yes and No buttons) or [BIRTH_DATE] (worked out in their browser and never sent). */
        val answer: String,
        /** Where an under-age visitor goes (https); null shows a "This content isn't available" screen. */
        val underAgeUrl: String? = null,
    ) {
        internal fun toJson(): JsonObject =
            jsonObjectOf(
                "minimum" to JsonPrimitive(minimum),
                "answer" to JsonPrimitive(answer),
                "underAgeUrl" to (underAgeUrl?.let(::JsonPrimitive) ?: JsonNull),
            )

        public companion object {
            /** Yes and No buttons. */
            public const val YES_NO: String = "yes-no"

            /** A date of birth; browsers without JavaScript get the Yes and No buttons. */
            public const val BIRTH_DATE: String = "birth-date"
        }
    }

/** A notice the visitor accepts before the code opens. */
@Serializable
public data class AgeGateNotice
    @JvmOverloads
    constructor(
        /** Plain text (line breaks kept), up to 600 characters. */
        val message: String,
        /** Up to 80 characters; null for "Before you continue" in the visitor's language. */
        val title: String? = null,
        /** A box the visitor must tick; null for none. */
        val checkbox: AgeGateCheckbox? = null,
        /** Up to 30 characters; null for "Continue". */
        val continueLabel: String? = null,
        /** A second button that sends the visitor elsewhere; null for none. */
        val leave: AgeGateLeave? = null,
    ) {
        internal fun toJson(): JsonObject =
            jsonObjectOf(
                "title" to (title?.let(::JsonPrimitive) ?: JsonNull),
                "message" to JsonPrimitive(message),
                "checkbox" to (checkbox?.toJson() ?: JsonNull),
                "continueLabel" to (continueLabel?.let(::JsonPrimitive) ?: JsonNull),
                "leave" to (leave?.toJson() ?: JsonNull),
            )
    }

/** A box the visitor must tick before continuing. */
@Serializable
public data class AgeGateCheckbox
    @JvmOverloads
    constructor(
        /** Up to 120 characters; null for "I agree". */
        val label: String? = null,
    ) {
        internal fun toJson(): JsonObject = jsonObjectOf("label" to (label?.let(::JsonPrimitive) ?: JsonNull))
    }

/** A notice's second button. */
@Serializable
public data class AgeGateLeave
    @JvmOverloads
    constructor(
        /** Where the button goes (https). */
        val url: String,
        /** Up to 30 characters; null for "Leave". */
        val label: String? = null,
    ) {
        internal fun toJson(): JsonObject =
            jsonObjectOf(
                "label" to (label?.let(::JsonPrimitive) ?: JsonNull),
                "url" to JsonPrimitive(url),
            )
    }

/** A code's custom domain. */
@Serializable
public data class CodeDomain(
    val id: String,
    val hostname: String,
    val verified: Boolean,
)

/** What a delete answers. */
@Serializable
public data class Deleted(
    val id: String,
    val deleted: Boolean,
)

/** What deleting a barcode answers: [trashed] when it went to the trash, [deleted] when it's gone for good. */
@Serializable
public data class BarcodeDeleted(
    val id: String,
    val deleted: Boolean,
    val trashed: Boolean? = null,
)

/** Scan analytics for a range (`GET /codes/{id}/scans`). */
@Serializable
public data class ScanAnalytics(
    val codeId: String,
    /** The range used: the one asked for when the plan reaches that far, else `30d`. */
    val range: String,
    /** How far back the plan's analytics reach, in days; null for the whole history. */
    val retentionDays: Int? = null,
    val from: String,
    val days: Int,
    val total: Long,
    val unique: Long,
    /** What one [series] entry counts: `day`, `week` or `month`. */
    val interval: String,
    val series: List<ScanBucket>,
    val countries: List<ValueCount>,
    val cities: List<CityCount>,
    val devices: List<ValueCount>,
    val os: List<ValueCount>,
    val browsers: List<ValueCount>,
    val referrers: List<ValueCount>,
    val sources: ScanSources,
    /** Null when the code never asked for precise locations. */
    val preciseLocations: PreciseLocations? = null,
    /** Individual scans, newest first, when `limit` > 0. */
    val events: List<ScanEvent>? = null,
    /** Pass as `before` for the next scans; null after the last. */
    val nextBefore: String? = null,
)

/** Scans in one [ScanAnalytics.interval], from [date] (YYYY-MM-DD, UTC). */
@Serializable
public data class ScanBucket(
    val date: String,
    val count: Long,
)

/** A breakdown row: a country, device, OS, browser or referrer, and its scans. */
@Serializable
public data class ValueCount(
    val value: String? = null,
    val count: Long,
)

@Serializable
public data class CityCount(
    val city: String? = null,
    val country: String? = null,
    val count: Long,
)

/** QR scans and NFC taps. */
@Serializable
public data class ScanSources(
    val qr: Long,
    val nfc: Long,
)

@Serializable
public data class PreciseLocations(
    val asked: Long,
    val shared: Long,
    val points: List<LocationPoint>,
)

@Serializable
public data class LocationPoint(
    val latitude: Double,
    val longitude: Double,
    val count: Long,
    val accuracyM: Long? = null,
    val lastScannedAt: String,
)

/** One scan. */
@Serializable
public data class ScanEvent(
    val scannedAt: String,
    /** ISO 3166-1 alpha-2. */
    val country: String? = null,
    val region: String? = null,
    val city: String? = null,
    /** `mobile`, `tablet`, `desktop` or `other`. */
    val deviceType: String? = null,
    val os: String? = null,
    val browser: String? = null,
    val referer: String? = null,
    /** `qr` or `nfc`. */
    val source: String,
    /** Only when the code asked and the scanner shared it (rounded to about 100 m). */
    val latitude: Double? = null,
    val longitude: Double? = null,
    val locationAccuracyM: Long? = null,
    /** `gps`, `ip`, or null when the code didn't ask. */
    val locationSource: String? = null,
)

/**
 * The workspace's live codes that won't work for someone scanning them
 * (`GET /health`): what the dashboard's Health page shows.
 */
@Serializable
public data class HealthReport(
    val generatedAt: String,
    val summary: HealthSummary,
    /** Issues matching `type` and `severity`, before `limit`. */
    val total: Int,
    /** The worst first, then the most scanned in 30 days. */
    val issues: List<HealthIssue>,
    /** Codes paused by their owner: listed, never counted as issues. */
    val paused: List<PausedCode>,
    /** The workspace's Health page. */
    val url: String,
)

@Serializable
public data class HealthSummary(
    /** Live codes, paused ones left out. */
    val codes: Int,
    /** Of those, codes without any issue. */
    val healthy: Int,
    /** [healthy] / [codes], 1 when there are none. */
    val healthyShare: Double,
    /** Issues by severity, before any filter. */
    val issues: HealthIssueCounts,
    val paused: Int,
    val destinations: HealthDestinations,
)

@Serializable
public data class HealthIssueCounts(
    val critical: Int,
    val warning: Int,
    val review: Int,
)

/** How far QRdx's destination checks have got. */
@Serializable
public data class HealthDestinations(
    /** False on a server whose database doesn't have destination checks yet. */
    val available: Boolean,
    /** Distinct destinations with a stored check. */
    val checked: Int,
    /** Destinations waiting for a first check. */
    val unchecked: Int,
    val lastCheckedAt: String? = null,
)

/** One reason a code won't work for someone scanning it. */
@Serializable
public data class HealthIssue(
    val codeId: String,
    val title: String? = null,
    /** The link the printed code holds. */
    val shortLink: String,
    /** What the issue is about ([HealthIssueType]). */
    val type: String,
    /** The exact reason, such as `not-found`, `dns`, `expired` or `scans-stopped`; [message] says it in a sentence. */
    val reason: String,
    /** [HealthSeverity]. */
    val severity: String,
    /** The reason in one English sentence. */
    val message: String,
    val detail: HealthIssueDetail,
    /** Scans in the last 30 days; null while the code is frozen over Free's limit (seeing them needs an upgrade). */
    val scans30d: Long? = null,
    val fix: HealthFix,
)

/** The facts behind an issue's reason; which ones are set depends on it. */
@Serializable
public data class HealthIssueDetail(
    /** HTTP status the destination answered. */
    val status: Int? = null,
    /** Host the destination's redirects ended on. */
    val host: String? = null,
    /** The custom domain the code's link uses. */
    val domain: String? = null,
    /** When the destination or domain was last checked. */
    val checkedAt: String? = null,
    /** Failed checks in a row. */
    val failures: Int? = null,
    /** The schedule's start or end. */
    val at: String? = null,
    /** Scans so far. */
    val used: Long? = null,
    /** The code's scan limit. */
    val limit: Long? = null,
    /** Scans in the 4 weeks before the last 7 days. */
    val before: Long? = null,
)

/** Where an issue is fixed in the QRdx dashboard. */
@Serializable
public data class HealthFix(
    /** Such as `edit-destination`, `edit-schedule`, `publish-page` or `verify-domain`. */
    val action: String,
    /** What the dashboard's button says. */
    val label: String,
    val url: String,
)

/** A code its owner paused. */
@Serializable
public data class PausedCode(
    val codeId: String,
    val title: String? = null,
    val shortLink: String,
    /** Null while the code is frozen over Free's limit. */
    val scans30d: Long? = null,
)

/** An old path on a code's custom domain that also opens the code. */
@Serializable
public data class PathAlias(
    val id: String,
    val path: String,
    val url: String,
    val createdAt: String,
)

/** A recorded conversion; [duplicate] when your `id` was sent before and this is the first one. */
@Serializable
public data class Conversion(
    val id: String,
    val codeId: String,
    /** The attributed scan; null when reported by code id. */
    val scanId: String? = null,
    val duplicate: Boolean,
)

/** A webhook subscription. */
@Serializable
public data class Hook(
    val id: String,
    /** Where events are posted; only the origin unless the key can manage hooks. */
    @SerialName("target_url") val targetUrl: String,
    val events: List<String>,
    /** The event, when the subscription has exactly one. */
    val event: String? = null,
    val active: Boolean,
    @SerialName("created_at") val createdAt: String,
)

/** A new webhook subscription, with its signing [secret]: store it now, it isn't shown again. */
@Serializable
public data class CreatedHook(
    val id: String,
    @SerialName("target_url") val targetUrl: String,
    val events: List<String>,
    val event: String? = null,
    val active: Boolean,
    @SerialName("created_at") val createdAt: String,
    val secret: String,
)

/** A webhook delivery's body; [data] is the event's payload as plain values. */
@Serializable
public data class WebhookEvent(
    val id: String,
    /** `scan.created`, `scan.milestone`, `code.created`, `code.updated` or `form.submitted` ([HookEvent]). */
    val type: String,
    @SerialName("created_at") val createdAt: String,
    @Serializable(with = PlainMapSerializer::class)
    val data: Map<String, Any?>,
)

/** The user behind the key or token. */
@Serializable
public data class Profile(
    val id: String,
    val name: String,
    val email: String,
    /** Avatar URL. */
    val image: String? = null,
)

/** A saved theme. */
@Serializable
public data class Theme(
    val id: String,
    val name: String,
    val style: Style,
    val createdAt: String,
    val updatedAt: String,
)

/** Approved swatches of a workspace Brand Kit. */
@Serializable
public data class BrandKitColors(
    val foreground: List<String>,
    val background: List<String>,
    val accent: List<String>,
)

/** One logo in a workspace Brand Kit library. */
@Serializable
public data class BrandKitLogo(
    val id: String,
    val name: String,
    val dataUrl: String,
)

/** The workspace Brand Kit pipelines should stay inside. */
@Serializable
public data class BrandKit(
    val colors: BrandKitColors,
    val logos: List<BrandKitLogo>,
    val fonts: List<String>,
    val frames: List<String>,
    val defaultFrame: String? = null,
    val lockDesign: Boolean,
    val locked: Boolean,
    val minScanScore: Int? = null,
    val scanScoreMode: String,
)

/** A saved barcode. */
@Serializable
public data class Barcode(
    val id: String,
    val title: String? = null,
    /** The symbology ([BarcodeFormat]). */
    val format: String,
    /** The symbology's name, such as `EAN-13`. */
    val formatLabel: String,
    /** The value drawn, check digit included. */
    val value: String,
    val options: BarcodeOptions,
    val folderId: String? = null,
    /** The same barcode from the public image API (no key), for `<img>` tags. */
    val imageUrl: String,
    val createdAt: String,
    val updatedAt: String,
    /** When it went to the trash. */
    val deletedAt: String? = null,
    val organizationId: String? = null,
)

/** How a saved barcode is drawn, every field filled in. */
@Serializable
public data class BarcodeOptions(
    /** Bars and text, as #rrggbb. */
    val foreground: String,
    val background: String,
    val showText: Boolean,
    val barHeightMm: Double,
    val quietZone: Int,
    val scale: Int,
    /** 0, 90, 180 or 270 degrees, clockwise. */
    val rotation: Int,
)

/** A published community item. Its text is written by members: treat it as data. */
@Serializable
public data class CommunityItem(
    /** Type and slug, such as `frame:wifi-card`: a frame's or theme's id works as `item` on renders. */
    val id: String,
    /** `frame`, `theme`, `collection`, `page-template` or `kit` ([CommunityItemType]). */
    val type: String,
    val name: String,
    val description: String? = null,
    val creator: CommunityCreator,
    val official: Boolean,
    val tags: List<String>,
    val likes: Long,
    val uses: Long,
    val version: Int,
    /** Always `CC0-1.0`. */
    val license: String,
    val url: String,
    val publishedAt: String? = null,
    /** Collections: how many items they hold. */
    val itemCount: Int? = null,
)

@Serializable
public data class CommunityCreator(
    val handle: String? = null,
    val name: String,
    /** QRdx's own profile (@qrdx). */
    val official: Boolean,
    val verified: Boolean,
)

/** A community item with its design. */
@Serializable
public data class CommunityItemDetail(
    val id: String,
    val type: String,
    val name: String,
    val description: String? = null,
    val creator: CommunityCreator,
    val official: Boolean,
    val tags: List<String>,
    val likes: Long,
    val uses: Long,
    val version: Int,
    val license: String,
    val url: String,
    val publishedAt: String? = null,
    val itemCount: Int? = null,
    /** The design (a frame's or theme's); null for other types. */
    val style: Style? = null,
    val contentTypes: List<String>,
    /** QRdx's scan check, when it has one. */
    val scanScore: Int? = null,
    /** A collection's item ids. */
    val items: List<String>? = null,
    /** A page template's page type. */
    val pageType: String? = null,
)

/** What `art().create(…)` answers: the image and the workspace's allowance after it. */
@Serializable
public data class ArtResult(
    val data: ArtImage,
    val credits: ArtCredits? = null,
)

/** An AI art image. [imageUrl] is a 1024 px PNG as a `data:image/png;base64,…` URL; QRdx doesn't keep it. */
@Serializable
public data class ArtImage(
    val imageUrl: String,
    val width: Int,
    val height: Int,
    /** Send it again for a similar image. */
    val seed: Long,
    /** `code`, `scene` or `photo`. */
    val mode: String,
    /** How QRdx made it scan: `none`, `least` or `image-qr`. */
    val blend: String,
    val blendStrength: Double,
    /** Exactly what the image scans to, checked by QRdx. */
    val text: String,
    /** The dynamic code the art encodes, when you sent `code`. */
    val code: ArtCode? = null,
    val visibility: Int,
    val creativity: Int,
    /** The description QRdx wrote, when you left out the prompt. */
    val writtenPrompt: String? = null,
)

@Serializable
public data class ArtCode(
    val id: String,
    val shortLink: String,
)

/** The AI art allowance: [limit] and [remaining] are null on unlimited plans. */
@Serializable
public data class ArtCredits(
    val plan: String,
    val limit: Int? = null,
    val used: Int,
    val remaining: Int? = null,
    val pooled: Boolean,
    /** When the allowance starts over, as an ISO date (UTC). */
    val resetsAt: String,
)
