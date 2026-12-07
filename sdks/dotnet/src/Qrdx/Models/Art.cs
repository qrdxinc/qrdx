namespace Qrdx;

/// <summary>An AI art QR code to make (<c>POST /art</c>). Send <see cref="Text"/> or <see cref="Code"/>.</summary>
public sealed record ArtRequest
{
    /// <summary>What the code encodes: a link or text, up to 300 characters.</summary>
    public string? Text { get; init; }

    /// <summary>The id of one of the workspace's dynamic codes, in place of <see cref="Text"/>: the art encodes its short link.</summary>
    public string? Code { get; init; }

    /// <summary>The artwork to paint, in plain words; left out, QRdx writes one (<see cref="ArtImage.WrittenPrompt"/>).</summary>
    public string? Prompt { get; init; }

    /// <summary>What to keep out of the picture.</summary>
    public string? NegativePrompt { get; init; }

    /// <summary>QR visibility, 0 to 100 in steps of 5: higher shows the code more clearly, lower favours the picture.</summary>
    public int? Visibility { get; init; }

    /// <summary>0 follows the prompt literally, 100 interprets it freely.</summary>
    public int? Creativity { get; init; }

    /// <summary>Send a seed again for a similar image; random when left out.</summary>
    public long? Seed { get; init; }

    /// <summary>A reference image for colours and shapes, as a PNG or JPEG <c>data:</c> URL.</summary>
    public string? Reference { get; init; }

    /// <summary>How the code sits in the art.</summary>
    public ArtMode? Mode { get; init; }

    /// <summary>A quick look, combined with <see cref="Prompt"/>.</summary>
    public ArtStyle? Style { get; init; }

    /// <summary>Photo mode only: your picture as a PNG or JPEG <c>data:</c> URL (at most 1 MB).</summary>
    public string? Photo { get; init; }
}

/// <summary>AI art and the workspace's remaining allowance.</summary>
public sealed record ArtResult
{
    /// <summary>The image.</summary>
    public required ArtImage Data { get; init; }

    /// <summary>The allowance after this image.</summary>
    public required ArtCredits? Credits { get; init; }
}

/// <summary>An AI art QR code.</summary>
public sealed record ArtImage
{
    /// <summary>The image, a 1024 px square PNG, as a <c>data:image/png;base64,…</c> URL. QRdx doesn't keep it.</summary>
    public required string ImageUrl { get; init; }

    /// <summary>Width in pixels.</summary>
    public required int Width { get; init; }

    /// <summary>Height in pixels.</summary>
    public required int Height { get; init; }

    /// <summary>The seed, to send again for a similar image.</summary>
    public required long Seed { get; init; }

    /// <summary>How the code sits in the art.</summary>
    public required ArtMode Mode { get; init; }

    /// <summary>How QRdx made it scan.</summary>
    public required ArtBlend Blend { get; init; }

    /// <summary>How strong the blend is, 0 (as drawn) to 1 (Image QR).</summary>
    public required double BlendStrength { get; init; }

    /// <summary>Exactly what the image scans to, checked by QRdx.</summary>
    public required string Text { get; init; }

    /// <summary>The dynamic code the art encodes, when you sent <see cref="ArtRequest.Code"/>.</summary>
    public required ArtCode? Code { get; init; }

    /// <summary>The QR visibility used.</summary>
    public required int Visibility { get; init; }

    /// <summary>The creativity used.</summary>
    public required int Creativity { get; init; }

    /// <summary>The description QRdx wrote, when you left out <see cref="ArtRequest.Prompt"/>.</summary>
    public string? WrittenPrompt { get; init; }
}

/// <summary>The dynamic code an AI art image encodes.</summary>
public sealed record ArtCode
{
    /// <summary>The code's id.</summary>
    public required string Id { get; init; }

    /// <summary>Its short link.</summary>
    public required string ShortLink { get; init; }
}

/// <summary>The workspace's AI art allowance.</summary>
public sealed record ArtCredits
{
    /// <summary>The plan.</summary>
    public required Plan Plan { get; init; }

    /// <summary>Images per calendar month (UTC) on the plan.</summary>
    public required int? Limit { get; init; }

    /// <summary>Images made this month, this one included.</summary>
    public required int Used { get; init; }

    /// <summary>Images left this month.</summary>
    public required int? Remaining { get; init; }

    /// <summary>Shared by everyone in the workspace (Business).</summary>
    public required bool Pooled { get; init; }

    /// <summary>When the allowance starts over, as an ISO date (UTC).</summary>
    public required string ResetsAt { get; init; }
}
