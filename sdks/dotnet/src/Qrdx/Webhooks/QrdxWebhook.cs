using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Qrdx.Http;
using Qrdx.Json;

namespace Qrdx;

/// <summary>A webhook delivery's signature header is missing, malformed, too old, or doesn't match.</summary>
public sealed class InvalidSignatureException : QrdxException
{
    /// <summary>The exception.</summary>
    /// <param name="message">Why the delivery was refused.</param>
    public InvalidSignatureException(string message)
        : base(message)
    {
    }
}

/// <summary>
/// Checks that a webhook delivery came from QRdx (https://qrdx.dev/docs/webhooks#verify-signatures).
/// Each delivery carries <c>X-QRdx-Signature: t=&lt;unix seconds&gt;,v1=&lt;hex&gt;</c>, where <c>v1</c> is the
/// HMAC-SHA256 of <c>&lt;t&gt;.&lt;raw body&gt;</c> with the hook's signing secret.
/// </summary>
/// <remarks>
/// Hash the raw body exactly as it arrived, before any JSON parsing or model binding: in ASP.NET Core,
/// read <c>Request.Body</c> yourself. The check reads the header as QRdx's own server does: any
/// <c>v1</c> may match, <c>t</c> is ASCII digits, and a malformed or oversized header is refused, never
/// thrown on. Signatures are compared in constant time.
/// </remarks>
public static class QrdxWebhook
{
    /// <summary>The header that carries the signature.</summary>
    public const string SignatureHeader = "X-QRdx-Signature";

    /// <summary>How far a delivery's timestamp may be from now: five minutes.</summary>
    public static TimeSpan DefaultTolerance { get; } = TimeSpan.FromMinutes(5);

    /// <summary>Throws unless <paramref name="header"/> signs <paramref name="payload"/> with <paramref name="secret"/>.</summary>
    /// <param name="payload">The raw request body, as text (it's hashed as UTF-8).</param>
    /// <param name="header">The <c>X-QRdx-Signature</c> header, or null when the request had none.</param>
    /// <param name="secret">The hook's signing secret.</param>
    /// <param name="tolerance">How far the timestamp may be from now (five minutes by default).</param>
    /// <param name="now">The current time, for replaying a delivery; the clock's by default.</param>
    /// <exception cref="InvalidSignatureException">The delivery isn't signed by this secret, or is too old.</exception>
    public static void Verify(string payload, string? header, string secret, TimeSpan? tolerance = null, DateTimeOffset? now = null) =>
        Verify(Utf8(payload), header, secret, tolerance, now);

    /// <summary>Throws unless <paramref name="header"/> signs <paramref name="payload"/> with <paramref name="secret"/>.</summary>
    /// <param name="payload">The raw request body's bytes.</param>
    /// <param name="header">The <c>X-QRdx-Signature</c> header, or null when the request had none.</param>
    /// <param name="secret">The hook's signing secret.</param>
    /// <param name="tolerance">How far the timestamp may be from now (five minutes by default).</param>
    /// <param name="now">The current time, for replaying a delivery; the clock's by default.</param>
    /// <exception cref="InvalidSignatureException">The delivery isn't signed by this secret, or is too old.</exception>
    public static void Verify(ReadOnlySpan<byte> payload, string? header, string secret, TimeSpan? tolerance = null, DateTimeOffset? now = null)
    {
        if (Problem(payload, header, secret, tolerance, now) is { } problem)
        {
            throw new InvalidSignatureException(problem);
        }
    }

    /// <summary>Whether <paramref name="header"/> signs <paramref name="payload"/> with <paramref name="secret"/>, within the tolerance.</summary>
    /// <param name="payload">The raw request body, as text (it's hashed as UTF-8).</param>
    /// <param name="header">The <c>X-QRdx-Signature</c> header, or null.</param>
    /// <param name="secret">The hook's signing secret.</param>
    /// <param name="tolerance">How far the timestamp may be from now (five minutes by default).</param>
    /// <param name="now">The current time; the clock's by default.</param>
    /// <returns>True when the delivery is signed and recent.</returns>
    public static bool TryVerify(string payload, string? header, string secret, TimeSpan? tolerance = null, DateTimeOffset? now = null) =>
        Problem(Utf8(payload), header, secret, tolerance, now) is null;

    /// <summary>Whether <paramref name="header"/> signs <paramref name="payload"/> with <paramref name="secret"/>, within the tolerance.</summary>
    /// <param name="payload">The raw request body's bytes.</param>
    /// <param name="header">The <c>X-QRdx-Signature</c> header, or null.</param>
    /// <param name="secret">The hook's signing secret.</param>
    /// <param name="tolerance">How far the timestamp may be from now (five minutes by default).</param>
    /// <param name="now">The current time; the clock's by default.</param>
    /// <returns>True when the delivery is signed and recent.</returns>
    public static bool TryVerify(ReadOnlySpan<byte> payload, string? header, string secret, TimeSpan? tolerance = null, DateTimeOffset? now = null) =>
        Problem(payload, header, secret, tolerance, now) is null;

    /// <summary>Verifies a delivery, then reads its body.</summary>
    /// <param name="payload">The raw request body, as text.</param>
    /// <param name="header">The <c>X-QRdx-Signature</c> header, or null.</param>
    /// <param name="secret">The hook's signing secret.</param>
    /// <param name="tolerance">How far the timestamp may be from now (five minutes by default).</param>
    /// <param name="now">The current time; the clock's by default.</param>
    /// <returns>The event.</returns>
    /// <exception cref="InvalidSignatureException">The delivery isn't signed by this secret, or is too old.</exception>
    /// <exception cref="QrdxDecodeException">The signed body isn't an event.</exception>
    public static WebhookEvent ConstructEvent(string payload, string? header, string secret, TimeSpan? tolerance = null, DateTimeOffset? now = null) =>
        ConstructEvent(Utf8(payload), header, secret, tolerance, now);

    /// <summary>Verifies a delivery, then reads its body.</summary>
    /// <param name="payload">The raw request body's bytes.</param>
    /// <param name="header">The <c>X-QRdx-Signature</c> header, or null.</param>
    /// <param name="secret">The hook's signing secret.</param>
    /// <param name="tolerance">How far the timestamp may be from now (five minutes by default).</param>
    /// <param name="now">The current time; the clock's by default.</param>
    /// <returns>The event.</returns>
    /// <exception cref="InvalidSignatureException">The delivery isn't signed by this secret, or is too old.</exception>
    /// <exception cref="QrdxDecodeException">The signed body isn't an event.</exception>
    public static WebhookEvent ConstructEvent(ReadOnlySpan<byte> payload, string? header, string secret, TimeSpan? tolerance = null, DateTimeOffset? now = null)
    {
        Verify(payload, header, secret, tolerance, now);
        try
        {
            return JsonSerializer.Deserialize(payload, QrdxJsonContext.Default.WebhookEvent)
                ?? throw new JsonException("The body is null.");
        }
        catch (JsonException error)
        {
            throw new QrdxDecodeException($"The signed body isn't a webhook event: {error.Message}", Encoding.UTF8.GetString(payload.ToArray()), error);
        }
    }

    /// <summary>A signature header for <paramref name="payload"/>, as QRdx sends it: for your own tests.</summary>
    /// <param name="payload">The body, as text (hashed as UTF-8).</param>
    /// <param name="secret">The signing secret.</param>
    /// <param name="timestamp">The signing time; now by default.</param>
    /// <returns>The <c>X-QRdx-Signature</c> value.</returns>
    public static string Sign(string payload, string secret, DateTimeOffset? timestamp = null) =>
        Sign(Utf8(payload), secret, timestamp);

    /// <summary>A signature header for <paramref name="payload"/>, as QRdx sends it: for your own tests.</summary>
    /// <param name="payload">The body's bytes.</param>
    /// <param name="secret">The signing secret.</param>
    /// <param name="timestamp">The signing time; now by default.</param>
    /// <returns>The <c>X-QRdx-Signature</c> value.</returns>
    public static string Sign(ReadOnlySpan<byte> payload, string secret, DateTimeOffset? timestamp = null)
    {
        Check.NotNull(secret);

        var seconds = (timestamp ?? DateTimeOffset.UtcNow).ToUnixTimeSeconds();
        return $"t={seconds.ToString(CultureInfo.InvariantCulture)},v1={Signature(payload, secret, seconds)}";
    }

    /// <summary>Why the delivery fails, or null when it passes; the same answers as QRdx's own <c>verifySignature</c>.</summary>
    private static string? Problem(ReadOnlySpan<byte> payload, string? header, string secret, TimeSpan? tolerance, DateTimeOffset? now)
    {
        Check.NotNull(secret);

        if (secret.Length == 0)
        {
            return "No signing secret was given.";
        }

        if (string.IsNullOrEmpty(header))
        {
            return $"No {SignatureHeader} header.";
        }

        // First pass: the last well-formed t, and whether there's any v1
        string? timestamp = null;
        var anySignature = false;
        foreach (var (key, value) in Parts(header!))
        {
            if (key == "t" && value.Length > 0 && IsAsciiDigits(value))
            {
                timestamp = value;
            }
            else if (key == "v1" && value.Length > 0)
            {
                anySignature = true;
            }
        }

        if (timestamp is null)
        {
            return $"The {SignatureHeader} header has no timestamp.";
        }

        if (!anySignature)
        {
            return $"The {SignatureHeader} header has no v1 signature.";
        }

        // The server reads t as a JavaScript number, so leading zeros don't count. Past 15 digits it's
        // more than 30 million years from now: outside any tolerance a TimeSpan can hold
        var digits = timestamp.TrimStart('0');
        var seconds = digits.Length == 0 ? 0 : digits.Length > 15 ? (long?)null : long.Parse(digits, CultureInfo.InvariantCulture);
        var current = (now ?? DateTimeOffset.UtcNow).ToUnixTimeMilliseconds() / 1000.0;
        if (seconds is null || Math.Abs(current - seconds.Value) > (tolerance ?? DefaultTolerance).TotalSeconds)
        {
            return "The timestamp is outside the tolerance (check the server's clock).";
        }

        // Second pass: any v1 may match. Hex is ASCII, so only a 64-character value can match
        var expected = Encoding.ASCII.GetBytes(Signature(payload, secret, seconds.Value));
        foreach (var (key, value) in Parts(header!))
        {
            if (key == "v1" && value.Length == expected.Length && FixedTimeEquals(Encoding.UTF8.GetBytes(value), expected))
            {
                return null;
            }
        }

        return "The signature doesn't match (hash the raw body, with the current secret).";
    }

    /// <summary>
    /// Each comma-separated part as JavaScript's <c>part.trim().split("=", 2)</c> reads it: the key, and the
    /// value up to a second <c>=</c>. Parts without <c>=</c> have no value and are skipped.
    /// </summary>
    private static IEnumerable<(string Key, string Value)> Parts(string header)
    {
        var start = 0;
        while (start <= header.Length)
        {
            var end = header.IndexOf(',', start);
            if (end < 0)
            {
                end = header.Length;
            }

            var (from, to) = TrimJs(header, start, end);
            var equals = header.IndexOf('=', from, to - from);
            if (equals >= 0)
            {
                var second = header.IndexOf('=', equals + 1, to - equals - 1);
                var valueEnd = second < 0 ? to : second;
                yield return (header.Substring(from, equals - from), header.Substring(equals + 1, valueEnd - equals - 1));
            }

            start = end + 1;
        }
    }

    /// <summary>The bounds of <c>text[start..end]</c> without JavaScript's <c>trim()</c> white space at either end.</summary>
    private static (int From, int To) TrimJs(string text, int start, int end)
    {
        while (start < end && IsJsWhiteSpace(text[start]))
        {
            start++;
        }

        while (end > start && IsJsWhiteSpace(text[end - 1]))
        {
            end--;
        }

        return (start, end);
    }

    // ECMAScript's WhiteSpace and LineTerminator: Zs, tab, VT, FF, BOM, LF, CR, U+2028 and U+2029.
    // Not U+0085 or U+200B, which .NET's Trim() would remove.
    private static bool IsJsWhiteSpace(char c) => c switch
    {
        '\t' or '\n' or '\v' or '\f' or '\r' or ' ' or '\u00A0' or '\u1680' or '\u2028' or '\u2029' or '\u202F' or '\u205F' or '\u3000' or '\uFEFF' => true,
        >= '\u2000' and <= '\u200A' => true,
        _ => false,
    };

    private static bool IsAsciiDigits(string value)
    {
        foreach (var c in value)
        {
            if (c is < '0' or > '9')
            {
                return false;
            }
        }

        return true;
    }

    private static string Signature(ReadOnlySpan<byte> payload, string secret, long timestamp)
    {
        var prefix = Encoding.ASCII.GetBytes(timestamp.ToString(CultureInfo.InvariantCulture) + ".");
        var message = new byte[prefix.Length + payload.Length];
        prefix.CopyTo(message, 0);
        payload.CopyTo(message.AsSpan(prefix.Length));
        var key = Encoding.UTF8.GetBytes(secret);
#if NET
        return Convert.ToHexStringLower(HMACSHA256.HashData(key, message));
#else
        using var hmac = new HMACSHA256(key);
        var hash = hmac.ComputeHash(message);
        var hex = new StringBuilder(hash.Length * 2);
        foreach (var b in hash)
        {
            hex.Append(b.ToString("x2", CultureInfo.InvariantCulture));
        }

        return hex.ToString();
#endif
    }

#if NET
    private static bool FixedTimeEquals(byte[] left, byte[] right) => CryptographicOperations.FixedTimeEquals(left, right);
#else
    // CryptographicOperations isn't in netstandard2.0: the same loop, which never stops early
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining | System.Runtime.CompilerServices.MethodImplOptions.NoOptimization)]
    private static bool FixedTimeEquals(byte[] left, byte[] right)
    {
        if (left.Length != right.Length)
        {
            return false;
        }

        var difference = 0;
        for (var i = 0; i < left.Length; i++)
        {
            difference |= left[i] ^ right[i];
        }

        return difference == 0;
    }
#endif

    private static byte[] Utf8(string payload) =>
        Encoding.UTF8.GetBytes(payload ?? throw new ArgumentNullException(nameof(payload)));
}
