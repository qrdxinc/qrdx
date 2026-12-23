using System.Text.Json;
using Qrdx.Http;
using Qrdx.Json;

namespace Qrdx;

/// <summary>
/// The QRdx REST API (https://qrdx.dev/docs/developers/rest-api).
/// </summary>
/// <remarks>
/// <para>
/// Create one client and share it: it's safe to use from any number of threads at once, like the
/// <see cref="HttpClient"/> under it. Every call is asynchronous and takes a <see cref="CancellationToken"/>.
/// </para>
/// <para>
/// A 429 is retried after its <c>Retry-After</c> (up to <see cref="QrdxClientOptions.MaxRetryWait"/>);
/// a 5xx or a dropped connection is retried only where repeating is safe: reads, updates, deletes,
/// code creation (it sends an <c>Idempotency-Key</c>), aliases, barcode images, art, and conversions
/// with your own id.
/// </para>
/// </remarks>
/// <example><code>
/// using var client = new QrdxClient(); // reads QRDX_API_KEY
/// var code = await client.Codes.CreateAsync(new CodeInput { DestinationUrl = "https://example.com/menu", Title = "Menu" });
/// Console.WriteLine(code.ShortLink);
/// </code></example>
public sealed class QrdxClient : IDisposable
{
    /// <summary>This library's version.</summary>
    public const string Version = "0.0.1";

    private static readonly Uri DefaultBaseUrl = new("https://api.qrdx.dev/v1");

    // What the engine draws when a design leaves these out; GET /qr's own defaults differ
    // (square shapes, margin 4), so RenderAsync sends them to draw the same code
    private static readonly Style EngineDefaults = new()
    {
        BodyPattern = BodyPattern.Circle,
        CornerEyePattern = CornerEyePattern.Gear,
        CornerEyeDotPattern = CornerEyeDotPattern.Circle,
        Margin = 0,
        Level = ErrorCorrectionLevel.Q,
    };

    private readonly ApiTransport _api;
    private readonly HttpClient? _ownedHttp;

    /// <summary>A client that reads its key from <c>QRDX_API_KEY</c>.</summary>
    public QrdxClient()
        : this(new QrdxClientOptions())
    {
    }

    /// <summary>A client with a key.</summary>
    /// <param name="apiKey">An API key (<c>qrdx_…</c>) or an OAuth access token; when null, <c>QRDX_API_KEY</c>.</param>
    public QrdxClient(string? apiKey)
        : this(new QrdxClientOptions { ApiKey = apiKey })
    {
    }

    /// <summary>A client with settings.</summary>
    /// <param name="options">The settings, copied now.</param>
    public QrdxClient(QrdxClientOptions options)
    {
        Check.NotNull(options);
        if (options.MaxRetries < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(options), options.MaxRetries, "MaxRetries must be 0 or more.");
        }

        if (options.MaxRetryWait < TimeSpan.Zero)
        {
            throw new ArgumentOutOfRangeException(nameof(options), options.MaxRetryWait, "MaxRetryWait can't be negative.");
        }

        if (options.Timeout <= TimeSpan.Zero && options.Timeout != Timeout.InfiniteTimeSpan)
        {
            throw new ArgumentOutOfRangeException(nameof(options), options.Timeout, "Timeout must be positive, or Timeout.InfiniteTimeSpan.");
        }

        var key = options.ApiKey ?? Environment.GetEnvironmentVariable("QRDX_API_KEY");
        var baseUrl = options.BaseUrl ?? FromEnvironment("QRDX_BASE_URL") ?? DefaultBaseUrl;
        if (!baseUrl.IsAbsoluteUri || (baseUrl.Scheme != Uri.UriSchemeHttps && baseUrl.Scheme != Uri.UriSchemeHttp))
        {
            throw new ArgumentException($"The base URL must be an absolute http(s) URL, not {baseUrl}.", nameof(options));
        }

        var http = options.HttpClient;
        if (http is null)
        {
            _ownedHttp = http = CreateHttpClient();
        }

        var agent = $"qrdx-dotnet/{Version} dotnet/{Environment.Version}";
        _api = new ApiTransport(
            http,
            string.IsNullOrEmpty(key) ? null : key,
            baseUrl.AbsoluteUri.TrimEnd('/'),
            string.IsNullOrWhiteSpace(options.UserAgent) ? agent : $"{options.UserAgent} {agent}",
            options.MaxRetries,
            options.MaxRetryWait,
            options.Timeout,
            options.TimeProvider ?? TimeProvider.System);

        Codes = new CodesService(_api);
        Aliases = new AliasesService(_api);
        Conversions = new ConversionsService(_api);
        Hooks = new HooksService(_api);
        Actions = new ActionsService(_api);
        Themes = new ThemesService(_api);
        Barcodes = new BarcodesService(_api);
        Community = new CommunityService(_api);
        Art = new ArtService(_api);
    }

    /// <summary>Dynamic QR codes and their scans.</summary>
    public CodesService Codes { get; }

    /// <summary>Old links on a code's custom domain that now open the code.</summary>
    public AliasesService Aliases { get; }

    /// <summary>Conversions credited to scans (Business).</summary>
    public ConversionsService Conversions { get; }

    /// <summary>Webhook subscriptions (Business).</summary>
    public HooksService Hooks { get; }

    /// <summary>Zapier and Make actions.</summary>
    public ActionsService Actions { get; }

    /// <summary>Saved designs.</summary>
    public ThemesService Themes { get; }

    /// <summary>Barcodes, drawn on the fly or saved.</summary>
    public BarcodesService Barcodes { get; }

    /// <summary>Community frames, themes and more. These calls never send your key.</summary>
    public CommunityService Community { get; }

    /// <summary>AI art QR codes.</summary>
    public ArtService Art { get; }

    /// <summary>The API's address, after the defaults.</summary>
    public Uri BaseUrl => new(_api.BaseUrl);

    /// <summary>The account the key belongs to (<c>GET /me</c>).</summary>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The profile.</returns>
    public async Task<Profile> MeAsync(CancellationToken cancellationToken = default)
    {
        var answer = await _api.SendAsync(ApiRequest.Get("/me"), QrdxJsonContext.Default.DataEnvelopeProfile, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>
    /// A QR code drawn by the API (<c>GET /qr</c>): every style and every format. No key is sent, as
    /// <c>GET /qr</c> limits by IP, unless the render uses a logo you uploaded (<see cref="RenderOptions.LogoFileId"/>).
    /// </summary>
    /// <param name="data">What the code encodes, up to 2,048 characters.</param>
    /// <param name="options">The design, format and size.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The image and its content type.</returns>
    public async Task<QrdxImage> RenderAsync(string data, RenderOptions? options = null, CancellationToken cancellationToken = default)
    {
        Check.NotNull(data);
        if (data.Length == 0)
        {
            throw new ArgumentException("Data can't be empty.", nameof(data));
        }

        options ??= new RenderOptions();
        var style = options.Style;
        // GET /qr layers style over an item, so defaults would replace the item's own design:
        // with an item, only the fields given are sent
        if (options.EngineDefaults && options.Item is null)
        {
            style = (style ?? new Style()) with
            {
                BodyPattern = style?.BodyPattern ?? EngineDefaults.BodyPattern,
                CornerEyePattern = style?.CornerEyePattern ?? EngineDefaults.CornerEyePattern,
                CornerEyeDotPattern = style?.CornerEyeDotPattern ?? EngineDefaults.CornerEyeDotPattern,
                Margin = style?.Margin ?? EngineDefaults.Margin,
                Level = style?.Level ?? EngineDefaults.Level,
            };
        }

        var styleJson = style is null ? null : JsonSerializer.Serialize(style, QrdxJsonContext.Default.Style);
        // A logo you uploaded needs the workspace's key; other renders send none
        var key = (options.LogoFileId ?? style?.LogoFileId) is not null ? KeyUse.Required : KeyUse.None;
        var request = new ApiRequest(HttpMethod.Get, "/qr") { Key = key, RetrySafe = true };
        request.Query
            .Add("data", data)
            .Add("format", (options.Format ?? QrImageFormat.Svg).Value)
            .Add("size", options.Size)
            .Add("style", styleJson is "{}" ? null : styleJson)
            .Add("item", options.Item)
            .Add("frame", options.Frame)
            .Add("frameText", options.FrameText)
            .Add("logoIcon", options.LogoIcon)
            .Add("logoFileId", options.LogoFileId);
        return await _api.SendForImageAsync(request, cancellationToken).ConfigureAwait(false);
    }

    /// <summary>Disposes the <see cref="HttpClient"/> the client made; one you passed in is left alone.</summary>
    public void Dispose() => _ownedHttp?.Dispose();

    private static Uri? FromEnvironment(string name) =>
        Environment.GetEnvironmentVariable(name) is { Length: > 0 } value ? new Uri(value) : null;

    private static HttpClient CreateHttpClient()
    {
#if NET
        // Pooled connections are renewed, so a long-lived client follows DNS changes
        var handler = new SocketsHttpHandler
        {
            PooledConnectionLifetime = TimeSpan.FromMinutes(5),
            AutomaticDecompression = System.Net.DecompressionMethods.All,
        };
#else
        var handler = new HttpClientHandler
        {
            AutomaticDecompression = System.Net.DecompressionMethods.GZip | System.Net.DecompressionMethods.Deflate,
        };
#endif
        // The client times each attempt itself
        return new HttpClient(handler) { Timeout = System.Threading.Timeout.InfiniteTimeSpan };
    }
}
