namespace Qrdx;

/// <summary>Settings for a <see cref="QrdxClient"/>. The client copies them when it's created; later changes don't reach it.</summary>
public sealed class QrdxClientOptions
{
    /// <summary>An API key (<c>qrdx_…</c>) or an OAuth access token. When null, <c>QRDX_API_KEY</c> is read; an empty key counts as none.</summary>
    public string? ApiKey { get; set; }

    /// <summary>The API's address, for a self-hosted deployment. When null, <c>QRDX_BASE_URL</c>, else <c>https://api.qrdx.dev/v1</c>.</summary>
    public Uri? BaseUrl { get; set; }

    /// <summary>Retries after a 429, or after a 5xx or a dropped connection when repeating is safe (2 by default; 0 turns them off).</summary>
    public int MaxRetries { get; set; } = 2;

    /// <summary>The longest <c>Retry-After</c> worth waiting for (60 seconds by default). A 429 asking for longer, such as a spent daily quota, throws <see cref="RateLimitedException"/> at once.</summary>
    public TimeSpan MaxRetryWait { get; set; } = TimeSpan.FromSeconds(60);

    /// <summary>How long one attempt may take (60 seconds by default; AI art gets at least 90). <see cref="Timeout.InfiniteTimeSpan"/> turns it off.</summary>
    public TimeSpan Timeout { get; set; } = TimeSpan.FromSeconds(60);

    /// <summary>
    /// The <see cref="System.Net.Http.HttpClient"/> to send with, such as one from <c>IHttpClientFactory</c>. The client never
    /// disposes it, never changes its settings, and ignores its <c>BaseAddress</c>. When null, the client makes its own.
    /// </summary>
    public HttpClient? HttpClient { get; set; }

    /// <summary>The clock for retry waits and <c>Retry-After</c> dates; <see cref="TimeProvider.System"/> by default. Tests pass their own.</summary>
    public TimeProvider? TimeProvider { get; set; }

    /// <summary>Your app's name and version, put in front of the library's <c>User-Agent</c>.</summary>
    public string? UserAgent { get; set; }
}
