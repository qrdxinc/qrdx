package dev.qrdx

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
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
