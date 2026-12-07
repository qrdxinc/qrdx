namespace Qrdx;

/// <summary>A code's scan analytics for a range of days (<c>GET /codes/{id}/scans</c>).</summary>
public sealed record ScanAnalytics
{
    /// <summary>The code's id.</summary>
    public required string CodeId { get; init; }

    /// <summary>The range used: the one asked for when the plan's history reaches that far, else 30 days.</summary>
    public required ScanRange Range { get; init; }

    /// <summary>How far back the plan's analytics reach, in days; <see langword="null"/> when the plan keeps the whole history.</summary>
    public required int? RetentionDays { get; init; }

    /// <summary>The start of the range (00:00 UTC).</summary>
    public required DateTimeOffset From { get; init; }

    /// <summary>Days the range covers, today included.</summary>
    public required int Days { get; init; }

    /// <summary>Scans in the range.</summary>
    public required long Total { get; init; }

    /// <summary>Unique visitors in the range.</summary>
    public required long Unique { get; init; }

    /// <summary>What one <see cref="Series"/> entry counts: a UTC day up to 3 years, then a week (from Monday) up to 10 years, then a month.</summary>
    public required ScanInterval Interval { get; init; }

    /// <summary>Scans per <see cref="Interval"/>, oldest first, one entry per bucket including empty ones.</summary>
    public required IReadOnlyList<ScanSeriesPoint> Series { get; init; }

    /// <summary>The top 10 countries.</summary>
    public required IReadOnlyList<ScanCount> Countries { get; init; }

    /// <summary>The top 10 cities.</summary>
    public required IReadOnlyList<ScanCity> Cities { get; init; }

    /// <summary>Top device types.</summary>
    public required IReadOnlyList<ScanCount> Devices { get; init; }

    /// <summary>Top operating systems.</summary>
    public required IReadOnlyList<ScanCount> Os { get; init; }

    /// <summary>Top browsers.</summary>
    public required IReadOnlyList<ScanCount> Browsers { get; init; }

    /// <summary>Top referrers.</summary>
    public required IReadOnlyList<ScanCount> Referrers { get; init; }

    /// <summary>Scans in the range by source; QR plus NFC is <see cref="Total"/>.</summary>
    public required ScanSources Sources { get; init; }

    /// <summary>Precise scan locations (Pro and Business); <see langword="null"/> on plans without them.</summary>
    public required PreciseLocations? PreciseLocations { get; init; }

    /// <summary>Individual scans, newest first; only when <see cref="ScanOptions.Limit"/> is above 0.</summary>
    public IReadOnlyList<ScanEvent>? Events { get; init; }

    /// <summary>Pass as <see cref="ScanOptions.Before"/> for the next page of <see cref="Events"/>; <see langword="null"/> on the last page.</summary>
    public string? NextBefore { get; init; }
}

/// <summary>Scans on one date (or week or month).</summary>
public sealed record ScanSeriesPoint
{
    /// <summary>The date, as the API writes it.</summary>
    public required string Date { get; init; }

    /// <summary>Scans.</summary>
    public required long Count { get; init; }
}

/// <summary>Scans for one value of a breakdown (a country, device, system, browser or referrer).</summary>
public sealed record ScanCount
{
    /// <summary>The value; <see langword="null"/> when it's unknown.</summary>
    public required string? Value { get; init; }

    /// <summary>Scans.</summary>
    public required long Count { get; init; }
}

/// <summary>Scans from one city.</summary>
public sealed record ScanCity
{
    /// <summary>The city; <see langword="null"/> when it's unknown.</summary>
    public required string? City { get; init; }

    /// <summary>Its country.</summary>
    public required string? Country { get; init; }

    /// <summary>Scans.</summary>
    public required long Count { get; init; }
}

/// <summary>QR scans and NFC taps.</summary>
public sealed record ScanSources
{
    /// <summary>Scans of the QR code.</summary>
    public required long Qr { get; init; }

    /// <summary>Visits through the code's NFC link.</summary>
    public required long Nfc { get; init; }
}

/// <summary>The precise locations scanners shared.</summary>
public sealed record PreciseLocations
{
    /// <summary>Scanners asked.</summary>
    public required long Asked { get; init; }

    /// <summary>Scanners who shared.</summary>
    public required long Shared { get; init; }

    /// <summary>The locations, rounded to about 100 m.</summary>
    public required IReadOnlyList<LocationPoint> Points { get; init; }
}

/// <summary>A shared location and its scans.</summary>
public sealed record LocationPoint
{
    /// <summary>Latitude.</summary>
    public required double Latitude { get; init; }

    /// <summary>Longitude.</summary>
    public required double Longitude { get; init; }

    /// <summary>Scans there.</summary>
    public required long Count { get; init; }

    /// <summary>The accuracy in metres, when known.</summary>
    public required int? AccuracyM { get; init; }

    /// <summary>The last scan there.</summary>
    public required DateTimeOffset LastScannedAt { get; init; }
}

/// <summary>One scan.</summary>
public sealed record ScanEvent
{
    /// <summary>When it happened.</summary>
    public required DateTimeOffset ScannedAt { get; init; }

    /// <summary>Country code.</summary>
    public required string? Country { get; init; }

    /// <summary>Region.</summary>
    public required string? Region { get; init; }

    /// <summary>City.</summary>
    public required string? City { get; init; }

    /// <summary>The kind of device.</summary>
    public required DeviceType? DeviceType { get; init; }

    /// <summary>Operating system.</summary>
    public required string? Os { get; init; }

    /// <summary>Browser.</summary>
    public required string? Browser { get; init; }

    /// <summary>The referring page.</summary>
    public required string? Referer { get; init; }

    /// <summary>A QR scan or an NFC tap.</summary>
    public required ScanSource Source { get; init; }

    /// <summary>Latitude, when the scanner shared it (Pro and Business).</summary>
    public required double? Latitude { get; init; }

    /// <summary>Longitude, when the scanner shared it (Pro and Business).</summary>
    public required double? Longitude { get; init; }

    /// <summary>The location's accuracy in metres.</summary>
    public required int? LocationAccuracyM { get; init; }

    /// <summary>Where the location came from.</summary>
    public required LocationSource? LocationSource { get; init; }
}

/// <summary>What <see cref="CodesService.ScansAsync"/> asks for.</summary>
public sealed record ScanOptions
{
    /// <summary>Days to cover, ending today (UTC); 30 days by default. A range longer than the plan's history gives 30 days.</summary>
    public ScanRange? Range { get; init; }

    /// <summary>Individual scans to include, 0 to 500 (0, the default, is totals only).</summary>
    public int? Limit { get; init; }

    /// <summary>Only scans before this time: the previous answer's <see cref="ScanAnalytics.NextBefore"/>.</summary>
    public string? Before { get; init; }
}
