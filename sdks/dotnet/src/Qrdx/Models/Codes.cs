using System.Text.Json.Nodes;
using System.Text.Json.Serialization;

namespace Qrdx;

/// <summary>
/// The fields every dynamic code answer has. <see cref="CodesService.CreateManyMinimalAsync"/>
/// returns these alone (<c>Prefer: return=minimal</c>); every other call returns a full <see cref="Code"/>.
/// </summary>
public record CodeSummary
{
    /// <summary>The code's id.</summary>
    public required string Id { get; init; }

    /// <summary>The back-half of the short link.</summary>
    public required string Slug { get; init; }

    /// <summary>The link the QR code encodes: on the code's custom domain once it is verified.</summary>
    public required string ShortLink { get; init; }

    /// <summary><c>https://qrdx.dev/q/&lt;slug&gt;</c>, which always works; <see langword="null"/> for a back-half chosen on a custom domain.</summary>
    public required string? DefaultShortLink { get; init; }

    /// <summary><see cref="ShortLink"/> with <c>?nfc</c> on the end, to write to NFC tags. It opens the same place; visits through it count as NFC taps.</summary>
    public required string NfcLink { get; init; }

    /// <summary>Where a scan sends people; change it any time.</summary>
    public required string DestinationUrl { get; init; }

    /// <summary>The name shown in the dashboard.</summary>
    public required string? Title { get; init; }

    /// <summary>Archived codes stop redirecting and free a plan slot; disabled codes were turned off by QRdx.</summary>
    public required CodeStatus Status { get; init; }

    /// <summary>When it was created.</summary>
    public required DateTimeOffset CreatedAt { get; init; }
}

/// <summary>A dynamic QR code.</summary>
public sealed record Code : CodeSummary
{
    /// <summary>The custom domain the code lives on, or <see langword="null"/>.</summary>
    public required CodeDomain? Domain { get; init; }

    /// <summary>What the code points to, such as <c>url</c>.</summary>
    public required string ContentType { get; init; }

    /// <summary>A redirect to <see cref="CodeSummary.DestinationUrl"/>, or a hosted page.</summary>
    public required CodeKind Kind { get; init; }

    /// <summary>The hosted page a page code opens; <see langword="null"/> for a redirect.</summary>
    public required string? PageId { get; init; }

    /// <summary>The code's design.</summary>
    public required Style? Style { get; init; }

    /// <summary>Scans so far.</summary>
    public required long ScanCount { get; init; }

    /// <summary>The last scan.</summary>
    public required DateTimeOffset? LastScannedAt { get; init; }

    /// <summary>When the code was archived.</summary>
    public required DateTimeOffset? ArchivedAt { get; init; }

    /// <summary>The last change.</summary>
    public required DateTimeOffset UpdatedAt { get; init; }

    /// <summary>The workspace that owns the code.</summary>
    public required string? OrganizationId { get; init; }

    /// <summary>Whether the code asks scanners for their precise location (Pro and Business).</summary>
    public required bool PreciseLocation { get; init; }

    /// <summary>The card chat and social apps show when the short link is shared; <see langword="null"/> when the code has none.</summary>
    public required LinkPreview? LinkPreview { get; init; }

    /// <summary>Frozen over a Free limit: the code keeps redirecting, but every change except archiving answers <c>402 CODE_FROZEN</c> and its scans aren't recorded until the workspace upgrades or archives codes.</summary>
    public required bool Frozen { get; init; }
}

/// <summary>
/// The card chat and social apps show when a code's short link is shared, served to their
/// link-preview bots only: people still go straight to the destination. A <see langword="null"/>
/// field is left off the card. Send one in <see cref="CodeInput.LinkPreview"/> or
/// <see cref="CodeUpdate.LinkPreview"/>.
/// </summary>
public sealed record LinkPreview
{
    /// <summary>The card's title, up to 70 characters.</summary>
    public string? Title { get; init; }

    /// <summary>The card's description, up to 200 characters.</summary>
    public string? Description { get; init; }

    /// <summary>A full https:// link to a public image; 1200×630 JPEG or PNG works best.</summary>
    public string? Image { get; init; }
}

/// <summary>A custom domain.</summary>
public sealed record CodeDomain
{
    /// <summary>The domain's id.</summary>
    public required string Id { get; init; }

    /// <summary>The host name, such as <c>go.example.com</c>.</summary>
    public required string Hostname { get; init; }

    /// <summary>Whether its DNS is verified.</summary>
    public required bool Verified { get; init; }
}

/// <summary>A new dynamic code.</summary>
public sealed record CodeInput
{
    /// <summary>Where a scan sends people: a full http(s) URL, up to 2,048 characters.</summary>
    public required string DestinationUrl { get; init; }

    /// <summary>The name shown in the dashboard, up to 100 characters.</summary>
    public string? Title { get; init; }

    /// <summary>The code's design.</summary>
    public Style? Style { get; init; }

    /// <summary>A verified custom domain for the short link.</summary>
    public string? DomainId { get; init; }

    /// <summary>A custom back-half for the short link (Pro and Business); generated when left out.</summary>
    public string? Slug { get; init; }

    /// <summary>The card chat and social apps show when the short link is shared.</summary>
    public LinkPreview? LinkPreview { get; init; }
}

/// <summary>Changes to a dynamic code. Only what you set is sent.</summary>
public sealed record CodeUpdate
{
    /// <summary>A new destination.</summary>
    public string? DestinationUrl { get; init; }

    /// <summary>A new title; <see langword="null"/> clears it.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    [JsonConverter(typeof(OmittableStringJsonConverter))]
    public Omittable<string?> Title { get; init; }

    /// <summary>A new design.</summary>
    public Style? Style { get; init; }

    /// <summary>A verified custom domain for the short link; <see langword="null"/> sends JSON null.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    [JsonConverter(typeof(OmittableStringJsonConverter))]
    public Omittable<string?> DomainId { get; init; }

    /// <summary>A custom back-half for the short link, such as <c>spring-menu</c> (Pro and Business).</summary>
    public string? Slug { get; init; }

    /// <summary>A new card for chat and social apps, replacing the whole card; <see langword="null"/> removes it.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    [JsonConverter(typeof(OmittableLinkPreviewJsonConverter))]
    public Omittable<LinkPreview?> LinkPreview { get; init; }

    /// <summary>True stops redirects and frees a plan slot; false restores the code.</summary>
    public bool? Archived { get; init; }

    /// <summary>Switch what the code opens, keeping its short link and scans: a redirect (send <see cref="DestinationUrl"/> with it) or a page (send <see cref="PageId"/> or <see cref="Page"/>).</summary>
    public CodeKind? Kind { get; init; }

    /// <summary>With a page kind: a hosted page of the workspace the code should open.</summary>
    public string? PageId { get; init; }

    /// <summary>With a page kind: a new hosted page from a template. It counts toward the plan's hosted pages.</summary>
    public CodePage? Page { get; init; }

    /// <summary>Ask scanners for their precise location (Pro and Business).</summary>
    public bool? PreciseLocation { get; init; }
}

/// <summary>A hosted page for a code.</summary>
public sealed record CodePage
{
    /// <summary>A hosted page type, such as <c>links</c> or <c>business</c>.</summary>
    public required string Type { get; init; }

    /// <summary>A template of that type; left out, its first template.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    [JsonConverter(typeof(OmittableStringJsonConverter))]
    public Omittable<string?> VariantId { get; init; }

    /// <summary>The page's name, up to 100 characters.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    [JsonConverter(typeof(OmittableStringJsonConverter))]
    public Omittable<string?> Title { get; init; }

    /// <summary>The page content (<c>{ version, theme, blocks }</c>), checked like a publish from the page editor; left out, the template's.</summary>
    public JsonNode? Content { get; init; }
}

/// <summary>Filters for <see cref="CodesService.ListAsync"/>.</summary>
public sealed record CodeListOptions
{
    /// <summary>Active (the default), archived or all codes.</summary>
    public CodeListStatus? Status { get; init; }

    /// <summary>Titles, destinations, notes and tags contain it, or it is the exact back-half or short link.</summary>
    public string? Query { get; init; }

    /// <summary>Codes per page, 1 to 100 (50 by default; <c>ListAllAsync</c> asks for 100).</summary>
    public int? Limit { get; init; }

    /// <summary>Codes to skip.</summary>
    public int? Offset { get; init; }
}

/// <summary>What a delete answers.</summary>
public sealed record DeleteResult
{
    /// <summary>The id of what was deleted.</summary>
    public required string Id { get; init; }

    /// <summary>True when it's gone for good. A barcode moved to the trash answers false here, with <see cref="Trashed"/> true.</summary>
    public required bool Deleted { get; init; }

    /// <summary>For barcodes: true when the barcode went to the trash rather than being deleted.</summary>
    public bool? Trashed { get; init; }
}

/// <summary>An old link on a code's custom domain that now opens the code.</summary>
public sealed record PathAlias
{
    /// <summary>The alias's id.</summary>
    public required string Id { get; init; }

    /// <summary>The old path, exact and case-sensitive, such as <c>/r/abc</c>; the query string never counts.</summary>
    public required string Path { get; init; }

    /// <summary>The old link: the code's custom domain and the path.</summary>
    public required string Url { get; init; }

    /// <summary>When it was added.</summary>
    public required DateTimeOffset CreatedAt { get; init; }
}
