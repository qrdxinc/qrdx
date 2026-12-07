using System.Text.Json;

namespace Qrdx;

/// <summary>
/// A QR code's design (<c>Style</c>), as the API takes and returns it. Every property is optional:
/// what's left out takes the default of whatever draws the code.
/// </summary>
/// <remarks>
/// <see cref="LogoIcon"/> and <see cref="LogoFileId"/> are for codes (<see cref="CodeInput.Style"/>,
/// <see cref="CodeUpdate.Style"/>) and come back on community items; <c>GET /qr</c> takes them as
/// <see cref="RenderOptions.LogoIcon"/> and <see cref="RenderOptions.LogoFileId"/> instead.
/// </remarks>
public sealed record Style
{
    /// <summary>The code's size in pixels.</summary>
    public double? Size { get; init; }

    /// <summary>The background: a colour, gradient or image.</summary>
    public Paint? BgColor { get; init; }

    /// <summary>The dots' colour: a colour, gradient, palette or image.</summary>
    public Paint? FgColor { get; init; }

    /// <summary>The corner eyes' outer rings.</summary>
    public Paint? EyeColor { get; init; }

    /// <summary>The corner eyes' centres.</summary>
    public Paint? DotColor { get; init; }

    /// <summary>How the dots are drawn.</summary>
    public BodyPattern? BodyPattern { get; init; }

    /// <summary>The corner eyes' outer shape.</summary>
    public CornerEyePattern? CornerEyePattern { get; init; }

    /// <summary>The corner eyes' centre shape.</summary>
    public CornerEyeDotPattern? CornerEyeDotPattern { get; init; }

    /// <summary>The error correction level.</summary>
    public ErrorCorrectionLevel? Level { get; init; }

    /// <summary>The quiet zone around the code, in modules.</summary>
    public double? Margin { get; init; }

    /// <summary>A call-to-action frame, such as a "Scan me" banner.</summary>
    public Frame? Frame { get; init; }

    /// <summary>Whether to show a logo in the centre.</summary>
    public bool? ShowLogo { get; init; }

    /// <summary>A logo image URL or data URI.</summary>
    public string? CustomLogo { get; init; }

    /// <summary>Logo QR or image QR (halftone) art built from an image.</summary>
    public StyleArt? Art { get; init; }

    /// <summary>Colours per corner eye, over <see cref="EyeColor"/> and <see cref="DotColor"/>.</summary>
    public EyeColors? EyeColors { get; init; }

    /// <summary>The size of each data module, 0.5 to 1 (1 by default).</summary>
    public double? ModuleScale { get; init; }

    /// <summary>Raise the level to H when the logo covers more than 7% of the code.</summary>
    public bool? AutoLevel { get; init; }

    /// <summary>The outline of the code: square, circle or heart.</summary>
    public CodeShape? Shape { get; init; }

    /// <summary>A shape of your own the code is filled into, instead of <see cref="Shape"/>.</summary>
    public Silhouette? Silhouette { get; init; }

    /// <summary>The logo's size, clear space and position.</summary>
    public LogoOptions? LogoOptions { get; init; }

    /// <summary>Shapes per corner eye, over <see cref="CornerEyePattern"/> and <see cref="CornerEyeDotPattern"/>.</summary>
    public EyeShapes? EyeShapes { get; init; }

    /// <summary>Whether the eyes' gradients run per eye or across the code.</summary>
    public EyeGradient? EyeGradient { get; init; }

    /// <summary>The background's corner radius as a share of the code's width, 0 to 0.5.</summary>
    public double? BgRadius { get; init; }

    /// <summary>A solid colour outside the rounded background.</summary>
    public string? Backdrop { get; init; }

    /// <summary>A light rim around the dark modules and eyes.</summary>
    public Halo? Halo { get; init; }

    /// <summary>A copy of the dark modules and eyes under them.</summary>
    public Shadow? Shadow { get; init; }

    /// <summary>How each dark module is surfaced (flat by default).</summary>
    public Finish? Finish { get; init; }

    /// <summary>A logo from QRdx's icon set, such as <c>instagram</c> or <c>wifi:black</c>.</summary>
    public string? LogoIcon { get; init; }

    /// <summary>A logo you uploaded to your workspace.</summary>
    public string? LogoFileId { get; init; }
}

/// <summary>A call-to-action frame around the code. A custom frame has <see cref="FrameStyle.Custom"/> and a <see cref="Spec"/>.</summary>
public sealed record Frame
{
    /// <summary>The frame's style.</summary>
    public required FrameStyle Style { get; init; }

    /// <summary>The label, up to 24 characters.</summary>
    public string? Text { get; init; }

    /// <summary>The frame's colour.</summary>
    public string? Color { get; init; }

    /// <summary>The label's colour.</summary>
    public string? TextColor { get; init; }

    /// <summary>A second label, up to 24 characters.</summary>
    public string? SecondaryText { get; init; }

    /// <summary>The second colour.</summary>
    public string? SecondaryColor { get; init; }

    /// <summary>The label's size, 0.5 to 1.5.</summary>
    public double? FontScale { get; init; }

    /// <summary>A custom frame's JSON frame spec (<c>FrameSpec</c>), kept as JSON.</summary>
    public JsonElement? Spec { get; init; }
}

/// <summary>Logo QR or image QR (halftone) art built from an image.</summary>
public sealed record StyleArt
{
    /// <summary>How the image goes into the code.</summary>
    public required StyleArtMode Mode { get; init; }

    /// <summary>The image, as a small bitmap.</summary>
    public required StyleArtImage Image { get; init; }

    /// <summary>0 is a plain code, 1 the strongest effect (0.6 by default).</summary>
    public double? Intensity { get; init; }

    /// <summary>The look within the mode: blend for logo and colour for halftone by default.</summary>
    public StyleArtVariant? Variant { get; init; }

    /// <summary>Logo mode: colour the eyes from the logo (true by default).</summary>
    public bool? MatchEyes { get; init; }
}

/// <summary>The image of <see cref="StyleArt"/>: a small RGBA bitmap sampled from the source image.</summary>
public sealed record StyleArtImage
{
    /// <summary>Width in pixels, 1 to 192.</summary>
    public required int Width { get; init; }

    /// <summary>Height in pixels, 1 to 192.</summary>
    public required int Height { get; init; }

    /// <summary>Base64 of the RGBA bytes, row by row (width × height × 4 bytes).</summary>
    public required string Data { get; init; }
}

/// <summary>Colours per corner eye.</summary>
public sealed record EyeColors
{
    /// <summary>The top-left eye.</summary>
    public EyePaints? TopLeft { get; init; }

    /// <summary>The top-right eye.</summary>
    public EyePaints? TopRight { get; init; }

    /// <summary>The bottom-left eye.</summary>
    public EyePaints? BottomLeft { get; init; }
}

/// <summary>An eye's two colours.</summary>
public sealed record EyePaints
{
    /// <summary>The outer ring.</summary>
    public Paint? Outer { get; init; }

    /// <summary>The centre.</summary>
    public Paint? Inner { get; init; }
}

/// <summary>Shapes per corner eye.</summary>
public sealed record EyeShapes
{
    /// <summary>The top-left eye.</summary>
    public EyeShape? TopLeft { get; init; }

    /// <summary>The top-right eye.</summary>
    public EyeShape? TopRight { get; init; }

    /// <summary>The bottom-left eye.</summary>
    public EyeShape? BottomLeft { get; init; }
}

/// <summary>An eye's two shapes.</summary>
public sealed record EyeShape
{
    /// <summary>The outer ring.</summary>
    public CornerEyePattern? Outer { get; init; }

    /// <summary>The centre.</summary>
    public CornerEyeDotPattern? Inner { get; init; }
}

/// <summary>The logo's size, clear space and position.</summary>
public sealed record LogoOptions
{
    /// <summary>The logo's width as a share of the code's, 0.1 to 0.3.</summary>
    public double? Size { get; init; }

    /// <summary>Clear space around the logo in modules, 0 to 2.</summary>
    public double? Padding { get; init; }

    /// <summary>The logo's centre across the code, 0 to 1.</summary>
    public double? X { get; init; }

    /// <summary>The logo's centre down the code, 0 to 1.</summary>
    public double? Y { get; init; }

    /// <summary>The shape the logo is cut to.</summary>
    public LogoShape? Shape { get; init; }

    /// <summary>The solid colour of a plate behind the logo, in the logo's shape.</summary>
    public string? Plate { get; init; }
}

/// <summary>A grid of cells the code is filled into, traced from a picture in the editor.</summary>
public sealed record Silhouette
{
    /// <summary>Always <c>silhouette</c>.</summary>
#pragma warning disable CA1822 // An instance property, so it's written with the rest
    public string Type => "silhouette";
#pragma warning restore CA1822

    /// <summary>Width in cells, 8 to 64.</summary>
    public required int Width { get; init; }

    /// <summary>Height in cells, 8 to 64.</summary>
    public required int Height { get; init; }

    /// <summary>The cells row by row, <c>1</c> inside and <c>0</c> outside.</summary>
    public required string Cells { get; init; }
}

/// <summary>A light rim around the dark modules and eyes.</summary>
public sealed record Halo
{
    /// <summary>The rim's colour.</summary>
    public string? Color { get; init; }

    /// <summary>The rim's width in modules, 0.1 to 0.5.</summary>
    public double? Width { get; init; }
}

/// <summary>A copy of the dark modules and eyes under them.</summary>
public sealed record Shadow
{
    /// <summary>The shadow's colour.</summary>
    public string? Color { get; init; }

    /// <summary>Its opacity, 0.1 to 1.</summary>
    public double? Opacity { get; init; }

    /// <summary>The shift across in modules, -0.3 to 0.3.</summary>
    public double? Dx { get; init; }

    /// <summary>The shift down in modules, -0.3 to 0.3.</summary>
    public double? Dy { get; init; }
}
