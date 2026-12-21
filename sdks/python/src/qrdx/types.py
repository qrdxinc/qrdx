"""Typed shapes of the QRdx API's JSON (``apps/app/public/openapi.json``).

Responses are plain dicts with these keys, as the API sends them (camelCase,
except hooks and webhook events, which use snake_case).
"""

from __future__ import annotations

from typing import Any, Literal, TypedDict

ErrorLevel = Literal["L", "M", "Q", "H"]
CodeStatus = Literal["active", "archived", "disabled"]
CodeKind = Literal["redirect", "page"]
HookEvent = Literal[
    "scan.created", "scan.milestone", "code.created", "code.updated", "form.submitted"
]
ScanRange = Literal["7d", "30d", "90d", "6m", "365d", "1095d", "all"]
QRImageFormat = Literal["svg", "png", "webp", "bmp", "ico", "gif", "tiff", "tiff-cmyk", "eps"]
BarcodeImageType = Literal["png", "jpg", "webp", "avif", "bmp", "svg", "pdf", "eps"]
BarcodeFormat = Literal[
    "ean13",
    "ean8",
    "upca",
    "upce",
    "isbn",
    "issn",
    "ismn",
    "code128",
    "code39",
    "code93",
    "codabar",
    "itf14",
    "gs1-128",
    "gs1-databar",
    "gs1-databar-expanded",
    "intelligent-mail",
    "datamatrix",
    "pdf417",
    "aztec",
    "microqr",
    "rmqr",
    "maxicode",
    "dotcode",
]
CommunityItemType = Literal["frame", "theme", "collection", "page-template", "kit"]


class GradientStop(TypedDict):
    color: str
    offset: float


class SolidColor(TypedDict):
    type: Literal["solid"]
    color: str


class _LinearGradient(TypedDict):
    type: Literal["linear"]
    stops: list[GradientStop]


class LinearGradient(_LinearGradient, total=False):
    angle: float


class RadialGradient(TypedDict):
    type: Literal["radial"]
    stops: list[GradientStop]


class Style(TypedDict, total=False):
    """A QR design as the API stores it (a code's ``style``, a theme)."""

    size: float
    bgColor: Any
    fgColor: Any
    eyeColor: Any
    dotColor: Any
    bodyPattern: str
    cornerEyePattern: str
    cornerEyeDotPattern: str
    level: ErrorLevel
    margin: float
    frame: dict[str, Any]
    showLogo: bool
    customLogo: str
    logoIcon: str
    logoFileId: str
    logoOptions: dict[str, Any]
    art: dict[str, Any]
    eyeColors: dict[str, Any]
    moduleScale: float
    autoLevel: bool
    shape: str
    silhouette: dict[str, Any]
    eyeShapes: dict[str, Any]
    eyeGradient: Literal["corner", "code"]
    bgRadius: float
    backdrop: str
    halo: dict[str, Any]
    shadow: dict[str, Any]
    finish: str


class CodeDomain(TypedDict):
    id: str
    hostname: str
    verified: bool


class LinkPreview(TypedDict, total=False):
    """The card chat and social apps show when a code's short link is shared.

    Served to their link-preview bots only: people still go straight to the
    destination. A key left out or None is left off the card. The API always
    answers all three keys.
    """

    title: str | None
    """Up to 70 characters."""
    description: str | None
    """Up to 200 characters."""
    image: str | None
    """A full https:// link to a public image; 1200x630 JPEG or PNG works best."""


class Code(TypedDict):
    """A dynamic code."""

    id: str
    slug: str
    shortLink: str
    defaultShortLink: str | None
    nfcLink: str
    domain: CodeDomain | None
    destinationUrl: str
    title: str | None
    contentType: str
    kind: CodeKind
    pageId: str | None
    status: CodeStatus
    style: Style | None
    scanCount: int
    lastScannedAt: str | None
    archivedAt: str | None
    createdAt: str
    updatedAt: str
    organizationId: str | None
    preciseLocation: bool
    linkPreview: LinkPreview | None
    frozen: bool


class CodeSummary(TypedDict):
    """A created code as ``codes.create_many_minimal`` returns it (``Prefer: return=minimal``).

    It has these keys only: none of a ``Code``'s design, scans or other fields.
    """

    id: str
    slug: str
    shortLink: str
    defaultShortLink: str | None
    nfcLink: str
    destinationUrl: str
    title: str | None
    status: CodeStatus
    createdAt: str


class _CodeInput(TypedDict):
    destinationUrl: str


class CodeInput(_CodeInput, total=False):
    """One code for ``codes.create_many``."""

    title: str | None
    style: Style | None
    domainId: str | None
    slug: str | None
    linkPreview: LinkPreview | None


class Deleted(TypedDict):
    id: str
    deleted: bool


class Pagination(TypedDict):
    total: int
    limit: int
    offset: int


class ScanBucket(TypedDict):
    date: str
    count: int


class ScanEvent(TypedDict):
    """One scan (``codes.scans(..., limit=n)``, ``codes.iter_scan_events``)."""

    scannedAt: str
    country: str | None
    region: str | None
    city: str | None
    deviceType: Literal["mobile", "tablet", "desktop", "other"] | None
    os: str | None
    browser: str | None
    referer: str | None
    source: Literal["qr", "nfc"]
    latitude: float | None
    longitude: float | None
    locationAccuracyM: int | None
    locationSource: Literal["gps", "ip"] | None


_ScanAnalytics = TypedDict(
    "_ScanAnalytics",
    {
        "codeId": str,
        "range": ScanRange,
        "retentionDays": int | None,
        "from": str,
        "days": int,
        "total": int,
        "unique": int,
        "interval": Literal["day", "week", "month"],
        "series": list[ScanBucket],
        "countries": list[dict[str, Any]],
        "cities": list[dict[str, Any]],
        "devices": list[dict[str, Any]],
        "os": list[dict[str, Any]],
        "browsers": list[dict[str, Any]],
        "referrers": list[dict[str, Any]],
        "sources": dict[str, Any],
        "preciseLocations": dict[str, Any] | None,
    },
)


class ScanAnalytics(_ScanAnalytics, total=False):
    """Scans of one code over a range (``codes.scans``)."""

    events: list[ScanEvent]
    nextBefore: str | None


class PathAlias(TypedDict):
    id: str
    path: str
    url: str
    createdAt: str


class Conversion(TypedDict):
    id: str
    codeId: str
    scanId: str | None
    duplicate: bool


class Hook(TypedDict):
    id: str
    target_url: str
    events: list[HookEvent]
    event: HookEvent | None
    active: bool
    created_at: str


class CreatedHook(Hook):
    """A new hook, with its signing secret (shown only once)."""

    secret: str


class WebhookEvent(TypedDict):
    """A webhook delivery's body."""

    id: str
    type: HookEvent
    created_at: str
    data: dict[str, Any]


class Profile(TypedDict):
    id: str
    name: str
    email: str
    image: str | None


class Theme(TypedDict):
    id: str
    name: str
    style: Style
    createdAt: str
    updatedAt: str


class BarcodeOptions(TypedDict):
    foreground: str
    background: str
    showText: bool
    barHeightMm: float
    quietZone: int
    scale: int
    rotation: int


class Barcode(TypedDict):
    """A saved barcode."""

    id: str
    title: str | None
    format: BarcodeFormat
    formatLabel: str
    value: str
    options: BarcodeOptions
    folderId: str | None
    imageUrl: str
    createdAt: str
    updatedAt: str
    deletedAt: str | None
    organizationId: str | None


class CommunityCreator(TypedDict, total=False):
    handle: str | None
    name: str


class _CommunityItem(TypedDict):
    id: str
    type: CommunityItemType
    name: str
    description: str | None
    creator: CommunityCreator
    official: bool
    tags: list[str]
    likes: int
    uses: int
    version: int
    license: str
    url: str
    publishedAt: str | None


class CommunityItem(_CommunityItem, total=False):
    itemCount: int


class CommunityItemDetail(CommunityItem, total=False):
    style: Any
    contentTypes: list[str]
    scanScore: Any
    items: list[Any]
    pageType: str


class _ArtImage(TypedDict):
    imageUrl: str
    width: int
    height: int
    seed: int
    mode: Literal["code", "scene", "photo"]
    blend: Literal["none", "least", "image-qr"]
    blendStrength: float
    text: str
    code: dict[str, str] | None
    visibility: int
    creativity: int


class ArtImage(_ArtImage, total=False):
    writtenPrompt: str


class ArtCredits(TypedDict):
    plan: Literal["free", "pro", "business"]
    limit: int | None
    used: int
    remaining: int | None
    pooled: bool
    resetsAt: str


class ArtResult(TypedDict):
    data: ArtImage
    credits: ArtCredits | None
