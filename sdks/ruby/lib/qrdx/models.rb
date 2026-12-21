# frozen_string_literal: true

module Qrdx
  # The custom domain a code lives on.
  CodeDomain = Model.define("id", "hostname", "verified")

  # The card chat and social apps show when a code's short link is shared, served to their
  # link-preview bots only (people still go straight to the destination). A nil field is left off
  # the card. +codes.create+ and +codes.update+ take one as +link_preview:+.
  LinkPreview = Model.define("title", "description", "image")

  # A dynamic QR code. +short_link+ is what the QR code encodes; +style+ is its design (a Hash in
  # the API's camelCase shape, which +codes.create+ and +render+ take back as it is).
  Code = Model.define(
    "id", "slug", "shortLink", "defaultShortLink", "nfcLink", "destinationUrl", "title", "contentType",
    "kind", "pageId", "status", "style", "scanCount", "lastScannedAt", "archivedAt", "createdAt", "updatedAt",
    "organizationId", "preciseLocation", "frozen",
    domain: CodeDomain, linkPreview: LinkPreview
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
