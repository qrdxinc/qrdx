# frozen_string_literal: true

module Qrdx
  # The custom domain a code lives on.
  CodeDomain = Model.define("id", "hostname", "verified")

  # The card chat and social apps show when a code's short link is shared, served to their
  # link-preview bots only (people still go straight to the destination). A nil field is left off
  # the card. +codes.create+ and +codes.update+ take one as +link_preview:+.
  LinkPreview = Model.define("title", "description", "image")

  # An age gate's checkbox: a box the visitor must tick before continuing. A nil +label+ shows
  # "I agree" in the visitor's language.
  AgeGateCheckbox = Model.define("label")

  # A notice's second button, which sends the visitor to +url+. A nil +label+ shows "Leave".
  AgeGateLeave = Model.define("label", "url")

  # A notice the visitor accepts before the code opens: +message+ (plain text, line breaks kept),
  # an optional +title+, +checkbox+, +continue_label+ and +leave+ button.
  AgeGateNotice = Model.define("title", "message", "continueLabel", checkbox: AgeGateCheckbox, leave: AgeGateLeave)

  # An age gate's question: the youngest age that may continue (+minimum+, 13 to 99), how visitors
  # answer (+answer+: "yes-no" or "birth-date") and where an under-age visitor goes
  # (+under_age_url+; nil shows a "This content isn't available" screen).
  AgeGateAge = Model.define("minimum", "answer", "underAgeUrl")

  # A screen shown before a code opens (Pro and Business): a question about the visitor's age, a
  # notice they accept, or both, with an optional +logo+. Visitors answer for themselves: it isn't
  # an ID check. +codes.create+ and +codes.update+ take one as +age_gate:+.
  AgeGate = Model.define("logo", age: AgeGateAge, notice: AgeGateNotice)

  # A dynamic QR code. +short_link+ is what the QR code encodes; +style+ is its design (a Hash in
  # the API's camelCase shape, which +codes.create+ and +render+ take back as it is).
  Code = Model.define(
    "id", "slug", "shortLink", "defaultShortLink", "nfcLink", "destinationUrl", "title", "contentType",
    "kind", "pageId", "status", "style", "scanCount", "lastScannedAt", "archivedAt", "createdAt", "updatedAt",
    "organizationId", "preciseLocation", "frozen",
    domain: CodeDomain, linkPreview: LinkPreview, ageGate: AgeGate
  )

  # A created code as +codes.create_many_minimal+ returns it (+Prefer: return=minimal+): these
  # fields only, none of a Code's design, scans or other fields. +codes.get+ returns the code in full.
  CodeSummary = Model.define(
    "id", "slug", "shortLink", "defaultShortLink", "nfcLink", "destinationUrl", "title", "status", "createdAt"
  )

  # The answer to a delete: the id, and +deleted+ (+trashed+ when a barcode went to the trash).
  Deleted = Model.define("id", "deleted", "trashed")

  # Scans on one day (or hour) of the range.
  ScanSeriesPoint = Model.define("date", "count")

  # Scans by one country, device type, operating system, browser or referrer.
  ScanCount = Model.define("value", "count")

  # Scans from one city.
  ScanCity = Model.define("city", "country", "count")

  # Scans by source: +qr+ + +nfc+ is the range's total.
  ScanSources = Model.define("qr", "nfc")

  # A place scanners shared their location from.
  LocationPoint = Model.define("latitude", "longitude", "count", "accuracyM", "lastScannedAt")

  # Precise locations: how many scanners were asked, how many shared, and where.
  PreciseLocations = Model.define("asked", "shared", points: [LocationPoint])

  # One scan.
  ScanEvent = Model.define(
    "scannedAt", "country", "region", "city", "latitude", "longitude", "locationAccuracyM", "locationSource",
    "deviceType", "os", "browser", "referer", "source"
  )

  # A code's scans over a range (+codes.scans+). +events+ and +next_before+ are there when you ask for
  # individual scans (+limit:+).
  ScanAnalytics = Model.define(
    "codeId", "range", "retentionDays", "from", "days", "total", "unique", "interval", "nextBefore",
    series: [ScanSeriesPoint], countries: [ScanCount], cities: [ScanCity], devices: [ScanCount],
    os: [ScanCount], browsers: [ScanCount], referrers: [ScanCount], sources: ScanSources,
    preciseLocations: PreciseLocations, events: [ScanEvent]
  )

  # Issues by severity, before any filter.
  HealthIssueCounts = Model.define("critical", "warning", "review")

  # How far QRdx's destination checks have got. +available+ is false on a server whose database
  # doesn't have destination checks yet.
  HealthDestinations = Model.define("available", "checked", "unchecked", "lastCheckedAt")

  # The counts at the top of a HealthReport: +codes+ is the live codes (paused ones left out),
  # +healthy+ those without any issue.
  HealthSummary = Model.define(
    "codes", "healthy", "healthyShare", "paused",
    issues: HealthIssueCounts, destinations: HealthDestinations
  )

  # The facts behind an issue's reason; which ones are set depends on it.
  HealthIssueDetail = Model.define(
    "status", "host", "domain", "checkedAt", "failures", "at", "used", "limit", "before"
  )

  # Where an issue is fixed in the QRdx dashboard: +label+ is what the button says.
  HealthFix = Model.define("action", "label", "url")

  # One reason a code won't work for someone scanning it. +reason+ is the exact reason
  # (+not-found+, +dns+, +expired+...), +message+ says it in a sentence; +scans30d+ is nil while
  # the code is frozen over Free's limit.
  HealthIssue = Model.define(
    "codeId", "title", "shortLink", "type", "reason", "severity", "message", "scans30d",
    detail: HealthIssueDetail, fix: HealthFix
  )

  # A code its owner paused: listed in a HealthReport, never counted as an issue.
  PausedCode = Model.define("codeId", "title", "shortLink", "scans30d")

  # The workspace's live codes that won't work for someone scanning them (+codes.health+): +issues+
  # the worst and most scanned first, +total+ those matching the filters before +limit+.
  HealthReport = Model.define(
    "generatedAt", "total", "url",
    summary: HealthSummary, issues: [HealthIssue], paused: [PausedCode]
  )

  # An old link on a code's custom domain that opens the code.
  PathAlias = Model.define("id", "path", "url", "createdAt")

  # A reported conversion. +duplicate+ is true when one with the same +id+ was already recorded.
  Conversion = Model.define("id", "codeId", "scanId", "duplicate")

  # A REST hook: an event subscription.
  Hook = Model.define("id", "target_url", "events", "event", "active", "created_at")

  # A new hook, with its signing +secret+ (shown only in this answer).
  CreatedHook = Model.define("id", "target_url", "events", "event", "active", "created_at", "secret")

  # A webhook delivery's body (or a sample of one). +data+ is a Hash with the event's fields.
  WebhookEvent = Model.define("id", "type", "created_at", "data")

  # The user a key or token acts for.
  Profile = Model.define("id", "name", "email", "image")

  # A saved theme. +style+ is its design, which +codes.create+ and +render+ take as it is.
  Theme = Model.define("id", "name", "style", "createdAt", "updatedAt")

  # Approved swatches of a workspace Brand Kit.
  BrandKitColors = Model.define("foreground", "background", "accent")

  # One logo in a workspace Brand Kit library.
  BrandKitLogo = Model.define("id", "name", "dataUrl")

  # The workspace Brand Kit pipelines should stay inside.
  BrandKit = Model.define(
    "fonts", "frames", "defaultFrame", "lockDesign", "locked", "minScanScore", "scanScoreMode",
    colors: BrandKitColors, logos: [BrandKitLogo]
  )

  # How a saved barcode is drawn.
  BarcodeOptions = Model.define("foreground", "background", "showText", "barHeightMm", "quietZone", "scale", "rotation")

  # A saved barcode.
  Barcode = Model.define(
    "id", "title", "format", "formatLabel", "value", "folderId", "imageUrl", "createdAt", "updatedAt",
    "deletedAt", "organizationId",
    options: BarcodeOptions
  )

  # Who published a community item.
  CommunityCreator = Model.define("handle", "name", "official", "verified")

  # A community frame, theme, template, collection or kit.
  CommunityItem = Model.define(
    "id", "type", "name", "description", "official", "tags", "likes", "uses", "version", "license", "url",
    "publishedAt", "itemCount",
    creator: CommunityCreator
  )

  # A community item with its design (+style+) and the rest of its details.
  CommunityItemDetail = Model.define(
    "id", "type", "name", "description", "official", "tags", "likes", "uses", "version", "license", "url",
    "publishedAt", "itemCount", "style", "contentTypes", "scanScore", "items", "pageType",
    creator: CommunityCreator
  )

  # The dynamic code an artwork encodes.
  ArtCode = Model.define("id", "shortLink")

  # AI QR art: +image_url+ is a PNG data URL. +code+ is there when you sent +code:+.
  ArtImage = Model.define(
    "imageUrl", "width", "height", "seed", "mode", "blend", "blendStrength", "text", "visibility", "creativity",
    "writtenPrompt",
    code: ArtCode
  )

  # The workspace's AI art allowance after an image.
  ArtCredits = Model.define("plan", "limit", "used", "remaining", "pooled", "resetsAt")

  # The answer to +art.create+: the image, and the allowance left (+credits+ may be nil).
  ArtResult = Model.define(data: ArtImage, credits: ArtCredits)
end
