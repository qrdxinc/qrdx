using System.Text.Json;
using System.Text.Json.Serialization;
using Qrdx.Json;

namespace Qrdx;

/// <summary>
/// A colour fill (<c>ColorConfig</c>): a CSS colour string, a solid colour, a gradient, an image or a palette.
/// A string converts to a <see cref="CssColor"/>, so <c>FgColor = "#1d4ed8"</c> works.
/// </summary>
/// <remarks>
/// Read a paint with pattern matching (<c>paint is LinearGradient gradient</c>). A paint type the API adds
/// after this version reads as an <see cref="UnknownPaint"/>, which writes back unchanged.
/// </remarks>
[JsonConverter(typeof(PaintJsonConverter))]
public abstract record Paint
{
    private protected Paint()
    {
    }

    /// <summary>A CSS colour string, such as <c>"#1d4ed8"</c>.</summary>
    /// <param name="color">The colour.</param>
    public static implicit operator Paint(string color) => new CssColor(color);
}

/// <summary>A CSS colour string, such as <c>"#1d4ed8"</c>; sent as a plain JSON string.</summary>
/// <param name="Color">The colour.</param>
public sealed record CssColor(string Color) : Paint
{
    /// <inheritdoc/>
    public override string ToString() => Color;
}

/// <summary>One colour, as an object (<c>{ "type": "solid", "color": … }</c>).</summary>
/// <param name="Color">The colour.</param>
public sealed record SolidColor(string Color) : Paint;

/// <summary>A linear gradient.</summary>
public sealed record LinearGradient : Paint
{
    /// <summary>At least two colour stops.</summary>
    public required IReadOnlyList<GradientStop> Stops { get; init; }

    /// <summary>The direction in degrees; the API takes 0 when it's left out.</summary>
    public double? Angle { get; init; }
}

/// <summary>A radial gradient, from the centre out.</summary>
public sealed record RadialGradient : Paint
{
    /// <summary>At least two colour stops.</summary>
    public required IReadOnlyList<GradientStop> Stops { get; init; }
}

/// <summary>An angular (conic) gradient.</summary>
public sealed record AngularGradient : Paint
{
    /// <summary>At least two colour stops.</summary>
    public required IReadOnlyList<GradientStop> Stops { get; init; }

    /// <summary>The start angle in degrees; the API takes 0 when it's left out.</summary>
    public double? Angle { get; init; }
}

/// <summary>A colour stop of a gradient.</summary>
/// <param name="Color">The colour.</param>
/// <param name="Offset">Where the colour sits, from 0 to 100.</param>
public sealed record GradientStop(string Color, double Offset);

/// <summary>A picture as a fill.</summary>
public sealed record ImagePaint : Paint
{
    /// <summary>The picture as a base64 <c>data:image/…</c> URL (PNG, JPEG, WebP or GIF), at most 1.5 MB. Links aren't accepted.</summary>
    public required string Src { get; init; }

    /// <summary>How the picture fills the area (cover by default).</summary>
    public ImageFit? Fit { get; init; }

    /// <summary>The picture's scale, 0.1 to 4 (1 by default).</summary>
    public double? Scale { get; init; }

    /// <summary>Where the picture is anchored (centre by default).</summary>
    public ImagePosition? Position { get; init; }

    /// <summary>The picture's opacity, 0 to 1 (1 by default).</summary>
    public double? Opacity { get; init; }

    /// <summary>A colour drawn under the picture.</summary>
    public string? Underlay { get; init; }
}

/// <summary>Several colours spread across the dots.</summary>
public sealed record PalettePaint : Paint
{
    /// <summary>Two to eight colours.</summary>
    public required IReadOnlyList<string> Colors { get; init; }

    /// <summary>How the colours are spread.</summary>
    public PaletteMode? Mode { get; init; }

    /// <summary>The seed of the spread, 0 to 999999.</summary>
    public int? Seed { get; init; }
}

/// <summary>A paint type this version of the library doesn't know; it writes back as it was read.</summary>
/// <param name="Json">The paint as the API sent it.</param>
public sealed record UnknownPaint(JsonElement Json) : Paint;
