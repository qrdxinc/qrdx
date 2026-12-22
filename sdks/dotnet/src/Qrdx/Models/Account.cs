namespace Qrdx;

/// <summary>The account a key or token belongs to (<c>GET /me</c>).</summary>
public sealed record Profile
{
    /// <summary>The user's id.</summary>
    public required string Id { get; init; }

    /// <summary>Their name.</summary>
    public required string Name { get; init; }

    /// <summary>Their email address.</summary>
    public required string Email { get; init; }

    /// <summary>Avatar URL.</summary>
    public required string? Image { get; init; }
}

/// <summary>A saved design.</summary>
public sealed record Theme
{
    /// <summary>The theme's id.</summary>
    public required string Id { get; init; }

    /// <summary>Its name.</summary>
    public required string Name { get; init; }

    /// <summary>The design; pass it as <see cref="CodeInput.Style"/> or <see cref="RenderOptions.Style"/>.</summary>
    public required Style Style { get; init; }

    /// <summary>When it was created.</summary>
    public required DateTimeOffset CreatedAt { get; init; }

    /// <summary>The last change.</summary>
    public required DateTimeOffset UpdatedAt { get; init; }
}

/// <summary>Approved swatches of a workspace Brand Kit.</summary>
public sealed record BrandKitColors
{
    /// <summary>Approved foreground colors.</summary>
    public required IReadOnlyList<string> Foreground { get; init; }

    /// <summary>Approved background colors.</summary>
    public required IReadOnlyList<string> Background { get; init; }

    /// <summary>Approved accent colors.</summary>
    public required IReadOnlyList<string> Accent { get; init; }
}

/// <summary>One logo in a workspace Brand Kit library.</summary>
public sealed record BrandKitLogo
{
    /// <summary>The logo's id.</summary>
    public required string Id { get; init; }

    /// <summary>Its name.</summary>
    public required string Name { get; init; }

    /// <summary>The image as a data URL.</summary>
    public required string DataUrl { get; init; }
}

/// <summary>The workspace Brand Kit pipelines should stay inside.</summary>
public sealed record BrandKit
{
    /// <summary>Approved colors.</summary>
    public required BrandKitColors Colors { get; init; }

    /// <summary>The logo library.</summary>
    public required IReadOnlyList<BrandKitLogo> Logos { get; init; }

    /// <summary>Approved fonts.</summary>
    public required IReadOnlyList<string> Fonts { get; init; }

    /// <summary>Approved frames.</summary>
    public required IReadOnlyList<string> Frames { get; init; }

    /// <summary>The default CTA frame, if any.</summary>
    public required string? DefaultFrame { get; init; }

    /// <summary>Whether non-admins are locked to the kit.</summary>
    public required bool LockDesign { get; init; }

    /// <summary>Whether this credential's role is locked.</summary>
    public required bool Locked { get; init; }

    /// <summary>The minimum scan score, if one is set.</summary>
    public required int? MinScanScore { get; init; }

    /// <summary><c>block</c> or <c>warn</c>.</summary>
    public required string ScanScoreMode { get; init; }
}

/// <summary>A recorded conversion (<c>POST /conversions</c>).</summary>
public sealed record Conversion
{
    /// <summary>The conversion's id, derived from your <see cref="ConversionInput.Id"/> when you send one.</summary>
    public required string Id { get; init; }

    /// <summary>The code it's credited to.</summary>
    public required string CodeId { get; init; }

    /// <summary>The attributed scan, or <see langword="null"/> when reported by code id.</summary>
    public required string? ScanId { get; init; }

    /// <summary>True when a conversion with the same id was already recorded.</summary>
    public required bool Duplicate { get; init; }
}
