using System.Text.Json.Serialization;

namespace Qrdx;

/// <summary>A saved barcode.</summary>
public sealed record Barcode
{
    /// <summary>The barcode's id.</summary>
    public required string Id { get; init; }

    /// <summary>The name shown in the dashboard.</summary>
    public required string? Title { get; init; }

    /// <summary>The symbology.</summary>
    public required BarcodeFormat Format { get; init; }

    /// <summary>The symbology's name, such as <c>EAN-13</c>.</summary>
    public required string FormatLabel { get; init; }

    /// <summary>The value drawn, check digit included.</summary>
    public required string Value { get; init; }

    /// <summary>How it's drawn.</summary>
    public required BarcodeOptions Options { get; init; }

    /// <summary>The folder it's in (the codes' folders), or <see langword="null"/>.</summary>
    public required string? FolderId { get; init; }

    /// <summary>The same barcode from the public image API (no key), for <c>&lt;img&gt;</c> tags.</summary>
    public required string ImageUrl { get; init; }

    /// <summary>When it was created.</summary>
    public required DateTimeOffset CreatedAt { get; init; }

    /// <summary>The last change.</summary>
    public required DateTimeOffset UpdatedAt { get; init; }

    /// <summary>When it went to the trash.</summary>
    public required DateTimeOffset? DeletedAt { get; init; }

    /// <summary>The workspace that owns it.</summary>
    public required string? OrganizationId { get; init; }
}

/// <summary>How a saved barcode is drawn.</summary>
public sealed record BarcodeOptions
{
    /// <summary>Bars and text, as <c>#rrggbb</c>.</summary>
    public required string Foreground { get; init; }

    /// <summary>The background, as <c>#rrggbb</c>.</summary>
    public required string Background { get; init; }

    /// <summary>The digits or text under linear barcodes.</summary>
    public required bool ShowText { get; init; }

    /// <summary>Bar height of linear barcodes, in millimetres at the vector size.</summary>
    public required double BarHeightMm { get; init; }

    /// <summary>Blank margin in modules (each side of linear barcodes, all round 2D codes).</summary>
    public required int QuietZone { get; init; }

    /// <summary>Pixels per module in raster images.</summary>
    public required int Scale { get; init; }

    /// <summary>Clockwise rotation in degrees: 0, 90, 180 or 270.</summary>
    public required int Rotation { get; init; }
}

/// <summary>How a new or changed barcode is drawn; what's left out keeps its default or current value.</summary>
public sealed record BarcodeOptionsInput
{
    /// <summary>Bars and text, as <c>#rrggbb</c>.</summary>
    public string? Foreground { get; init; }

    /// <summary>The background, as <c>#rrggbb</c>.</summary>
    public string? Background { get; init; }

    /// <summary>The digits or text under linear barcodes.</summary>
    public bool? ShowText { get; init; }

    /// <summary>Bar height of linear barcodes in millimetres, 5 to 60.</summary>
    public double? BarHeightMm { get; init; }

    /// <summary>Blank margin in modules, 0 to 20.</summary>
    public int? QuietZone { get; init; }

    /// <summary>Pixels per module in raster images, 1 to 10.</summary>
    public int? Scale { get; init; }

    /// <summary>Clockwise rotation in degrees: 0, 90, 180 or 270.</summary>
    public int? Rotation { get; init; }
}

/// <summary>A new saved barcode.</summary>
public sealed record BarcodeInput
{
    /// <summary>The symbology.</summary>
    public required BarcodeFormat Format { get; init; }

    /// <summary>The value to draw, up to 1,000 characters.</summary>
    public required string Value { get; init; }

    /// <summary>The name shown in the dashboard, up to 100 characters.</summary>
    public string? Title { get; init; }

    /// <summary>How it's drawn.</summary>
    public BarcodeOptionsInput? Options { get; init; }

    /// <summary>A folder (the codes' folders).</summary>
    public string? FolderId { get; init; }
}

/// <summary>Changes to a saved barcode. Only what you set is sent.</summary>
public sealed record BarcodeUpdate
{
    /// <summary>A new title; <see langword="null"/> clears it.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    [JsonConverter(typeof(OmittableStringJsonConverter))]
    public Omittable<string?> Title { get; init; }

    /// <summary>A new symbology.</summary>
    public BarcodeFormat? Format { get; init; }

    /// <summary>A new value.</summary>
    public string? Value { get; init; }

    /// <summary>Drawing options to change.</summary>
    public BarcodeOptionsInput? Options { get; init; }

    /// <summary>A folder; <see langword="null"/> takes the barcode out of its folder.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    [JsonConverter(typeof(OmittableStringJsonConverter))]
    public Omittable<string?> FolderId { get; init; }
}

/// <summary>Filters for <see cref="BarcodesService.ListAsync"/>.</summary>
public sealed record BarcodeListOptions
{
    /// <summary>Active (the default) or trashed barcodes.</summary>
    public BarcodeListStatus? Status { get; init; }

    /// <summary>Titles and values contain it.</summary>
    public string? Query { get; init; }

    /// <summary>Only this symbology.</summary>
    public BarcodeFormat? Format { get; init; }

    /// <summary>Only this folder's barcodes; <c>none</c> for those in no folder.</summary>
    public string? FolderId { get; init; }

    /// <summary>Barcodes per page, 1 to 100 (50 by default; <c>ListAllAsync</c> asks for 100).</summary>
    public int? Limit { get; init; }

    /// <summary>Barcodes to skip.</summary>
    public int? Offset { get; init; }
}

/// <summary>A barcode to draw, with no key (<c>GET</c> or <c>POST /barcode</c>).</summary>
public sealed record BarcodeRenderRequest
{
    /// <summary>The symbology.</summary>
    public required BarcodeFormat Format { get; init; }

    /// <summary>The value to draw, up to 1,000 characters.</summary>
    public required string Data { get; init; }

    /// <summary>The image format (SVG by default).</summary>
    public BarcodeImageType? Type { get; init; }

    /// <summary>Bars and text, as <c>#rrggbb</c>.</summary>
    public string? Fg { get; init; }

    /// <summary>The background, as <c>#rrggbb</c>.</summary>
    public string? Bg { get; init; }

    /// <summary>Pixels per module in raster images, 1 to 10.</summary>
    public int? Scale { get; init; }

    /// <summary>Bar height of linear barcodes in millimetres, 5 to 60.</summary>
    public double? Height { get; init; }

    /// <summary>Blank margin in modules, 0 to 20.</summary>
    public int? QuietZone { get; init; }

    /// <summary>Whether to print the text under linear barcodes.</summary>
    public bool? Text { get; init; }

    /// <summary>Clockwise rotation in degrees: 0, 90, 180 or 270.</summary>
    public int? Rotate { get; init; }
}

/// <summary>What <see cref="BarcodesService.ImageAsync"/> draws.</summary>
public sealed record BarcodeImageOptions
{
    /// <summary>The image format (SVG by default).</summary>
    public BarcodeImageType? Type { get; init; }

    /// <summary>Pixels per module in raster images, 1 to 10.</summary>
    public int? Scale { get; init; }
}
