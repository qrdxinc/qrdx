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
