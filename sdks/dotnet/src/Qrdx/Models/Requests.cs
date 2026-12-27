using System.Text.Json.Nodes;

namespace Qrdx;

/// <summary>The body of a Zapier or Make action (<c>POST /actions/{action}</c>).</summary>
public sealed class ActionInput
{
    /// <summary>Where the code sends scans (<c>create_dynamic_code</c> and <c>update_dynamic_code</c>).</summary>
    public string? DestinationUrl { get; init; }

    /// <summary>The code's title.</summary>
    public string? Title { get; init; }

    /// <summary>The code to update (<c>update_dynamic_code</c>).</summary>
    public string? Id { get; init; }

    /// <summary>What the QR image encodes (<c>generate_qr_image</c>).</summary>
    public string? Data { get; init; }

    /// <summary>The image size in pixels.</summary>
    public int? Size { get; init; }

    /// <summary><c>png</c> or <c>svg</c>.</summary>
    public string? Format { get; init; }
}

/// <summary>A QR code for <see cref="QrdxClient.RenderAsync"/> to draw through <c>GET /qr</c>.</summary>
public sealed record RenderOptions
{
    /// <summary>The design. Fields it leaves out take the engine's defaults; see <see cref="EngineDefaults"/>.</summary>
    public Style? Style { get; init; }

    /// <summary>The image format (SVG by default).</summary>
    public QrImageFormat? Format { get; init; }

    /// <summary>Width and height in pixels, 64 to 2048 (512 by default); with a frame, the code's width, and the frame adds to it.</summary>
    public int? Size { get; init; }

    /// <summary>A community theme or frame by id, such as <c>frame:wifi-table-card</c>. <see cref="Style"/> wins over it.</summary>
    public string? Item { get; init; }

    /// <summary>A built-in frame, or an official frame by id and version, such as <c>autumn-maple.v1</c>; <c>.latest</c> follows its redesigns.</summary>
    public string? Frame { get; init; }

    /// <summary>The frame's label, up to 24 characters ("Scan me" by default; empty hides it).</summary>
    public string? FrameText { get; init; }

    /// <summary>A logo QRdx draws: a quick icon such as <c>wifi</c>, or a brand by its Simple Icons slug; add <c>:black</c> or <c>:white</c> for those colours.</summary>
    public string? LogoIcon { get; init; }

    /// <summary>A logo you uploaded (PNG or JPEG, up to 1 MB), by file id. It needs your workspace's key, so a render with it (here or in <see cref="Style"/>) sends the key, and the image is private.</summary>
    public string? LogoFileId { get; init; }

    /// <summary>
    /// Fill the design's gaps with the engine's defaults (circle dots, gear eyes, circle centres, margin 0,
    /// level Q), so the image matches what QRdx's editor and libraries draw. True by default; false leaves
    /// them to <c>GET /qr</c>'s own (square shapes, margin 4). Never applied with <see cref="Item"/>, whose
    /// design the defaults would replace.
    /// </summary>
    public bool EngineDefaults { get; init; } = true;
}

/// <summary>How <see cref="CodesService.CreateAsync"/> and its batch forms send a create.</summary>
public sealed record CreateCodeOptions
{
    /// <summary>
    /// The <c>Idempotency-Key</c>: a retry with the same key and codes returns what the first request made.
    /// Each call gets a new one when it's left out, and its retries reuse it.
    /// </summary>
    public string? IdempotencyKey { get; init; }
}

/// <summary>A conversion to record (Business). Send <see cref="Sid"/> or <see cref="Code"/>.</summary>
public sealed record ConversionInput
{
    /// <summary>The <c>qrdx_sid</c> the short link appended to your page's URL.</summary>
    public string? Sid { get; init; }

    /// <summary>The code id, when no scan is known (requests with a key only).</summary>
    public string? Code { get; init; }

    /// <summary>What happened, such as <c>purchase</c> or <c>signup</c>.</summary>
    public string? Name { get; init; }

    /// <summary>The amount, with up to 2 decimals.</summary>
    public decimal? Value { get; init; }

    /// <summary>An ISO 4217 code; <c>USD</c> when a value has none.</summary>
    public string? Currency { get; init; }

    /// <summary>Your id for it, such as an order id. It makes retries safe: a repeat returns the first one.</summary>
    public string? Id { get; init; }

    /// <summary>Up to 20 extra keys, each a string, number, boolean or null.</summary>
    public JsonObject? Metadata { get; init; }
}
