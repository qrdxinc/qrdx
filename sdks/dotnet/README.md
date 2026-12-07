# Qrdx for .NET

The [QRdx](https://qrdx.dev) REST API for C#, F# and Visual Basic: dynamic QR codes, scans, webhooks, barcodes, themes, community designs and AI art, and QR images in every QRdx style through `GET /qr`. This package talks to the API; it draws nothing on your machine.

- Async throughout, with a `CancellationToken` on every call
- Typed models (immutable records), typed errors, `IAsyncEnumerable<T>` paging
- Retries that are safe: 429s after `Retry-After`, 5xx only where repeating can't do anything twice
- `HttpClient` and `System.Text.Json` source generation: no runtime dependencies on .NET 10, trimming- and Native AOT-safe
- .NET 10 and 11, and .NET Framework through its netstandard2.0 build (tested on .NET Framework 4.8; Microsoft recommends 4.7.2 or later for netstandard2.0 libraries)

## Install

```sh
dotnet add package Qrdx
```

or in your project file:

```xml
<PackageReference Include="Qrdx" Version="0.0.1" />
```

## Use

```csharp
using Qrdx;

using var client = new QrdxClient(); // reads QRDX_API_KEY

var code = await client.Codes.CreateAsync(new CodeInput
{
    DestinationUrl = "https://example.com/menu",
    Title = "Menu",
    Style = new Style { FgColor = "#1d4ed8", BodyPattern = BodyPattern.Rounded },
});
Console.WriteLine(code.ShortLink); // the link the printed code encodes

// Point the printed code somewhere else later
await client.Codes.UpdateAsync(code.Id, new CodeUpdate { DestinationUrl = "https://example.com/winter-menu" });
```

Settings go in `QrdxClientOptions`:

```csharp
var client = new QrdxClient(new QrdxClientOptions
{
    ApiKey = "qrdx_…",                  // else QRDX_API_KEY
    BaseUrl = new Uri("https://api.qrdx.dev/v1"), // else QRDX_BASE_URL, for a self-hosted deployment
    MaxRetries = 2,
    MaxRetryWait = TimeSpan.FromSeconds(60),
    Timeout = TimeSpan.FromSeconds(60), // per attempt; AI art gets at least 90 s
    HttpClient = httpClientFromAFactory, // optional; never disposed by the client
});
```

Create one client and share it: it's safe to use from many threads at once, like the `HttpClient` under it. With `IHttpClientFactory`, pass `factory.CreateClient("qrdx")` as `HttpClient`.

The services follow the API's sections: `client.Codes`, `Aliases`, `Conversions`, `Hooks`, `Themes`, `Barcodes`, `Community` and `Art`, plus `client.MeAsync()` and `client.RenderAsync(…)`.

`client.Codes.CreateManyMinimalAsync(codes)` sends `Prefer: return=minimal` and returns a `CodeSummary` per code: `Id`, `Slug`, `ShortLink`, `DefaultShortLink`, `NfcLink`, `DestinationUrl`, `Title`, `Status` and `CreatedAt`, without the design or scans. A large batch answers faster that way and stays under the 4 MB a response can carry; `Codes.GetAsync` returns a code in full (`Code` extends `CodeSummary`).

### Errors

Every API error is a `QrdxApiException` with the status, the API's stable `Code` (such as `SLUG_TAKEN`), its message, the body, `Details`, the headers and `RetryAfter`. Each status has its own type:

```csharp
try
{
    await client.Codes.GetAsync("cm0missing");
}
catch (NotFoundException)
{
    // 404
}
catch (RateLimitedException error)
{
    Console.WriteLine($"Try again in {error.RetryAfter}");
}
```

The others are `BadRequestException` (400), `UnauthorizedException` (401), `PaymentRequiredException` (402), `ForbiddenException` (403), `ConflictException` (409), `PayloadTooLargeException` (413), `UnsupportedMediaTypeException` (415), `UnprocessableEntityException` (422) and `ServerException` (5xx). A call that needs a key throws `MissingApiKeyException` before sending anything; a network failure or timeout, after retries, throws `QrdxConnectionException`. All of them derive from `QrdxException`.

### Pages

```csharp
await foreach (var code in client.Codes.ListAllAsync(new CodeListOptions { Status = CodeListStatus.All }))
{
    Console.WriteLine($"{code.Title}: {code.ScanCount} scans");
}
```

`ListAsync` returns one `Page<T>` (with `Total` and `HasMore`); `ListAllAsync` fetches the pages as you read. `client.Codes.ScanEventsAsync(id)` walks a code's individual scans the same way.

### Images

`RenderAsync` draws any design through `GET /qr` and returns the bytes and their content type. No key is sent for it, unless the design uses a logo you uploaded (`LogoFileId`).

```csharp
var image = await client.RenderAsync("https://example.com/menu", new RenderOptions
{
    Format = QrImageFormat.Png,
    Size = 1024,
    Style = new Style
    {
        FgColor = new LinearGradient { Stops = [new("#1d4ed8", 0), new("#9333ea", 100)], Angle = 45 },
        Frame = new Frame { Style = FrameStyle.BannerBottom, Text = "Scan me" },
    },
});
await image.SaveAsync("menu.png");
```

Fields the design leaves out take the QRdx engine's defaults (circle dots, gear eyes, circle centres, margin 0, level Q), so the image matches the editor; `EngineDefaults = false` leaves them to `GET /qr`'s own. With `Item` (a community theme or frame), no defaults are sent, because your `Style` wins over the item.

Colours take a CSS colour string or a paint: `SolidColor`, `LinearGradient`, `RadialGradient`, `AngularGradient`, `ImagePaint` or `PalettePaint`. Enumerations such as `BodyPattern` are string values with the API's names as static properties; a value added to the API later still reads and writes.

### Webhooks

`QrdxWebhook.Verify` checks a delivery's `X-QRdx-Signature` against the raw body, the way QRdx's own server does, and throws `InvalidSignatureException` when it doesn't match or is more than five minutes old. Read the body yourself, before any model binding:

```csharp
var secret = builder.Configuration["Qrdx:WebhookSecret"]!;

app.MapPost("/webhooks/qrdx", async (HttpRequest request) =>
{
    using var body = new MemoryStream();
    await request.Body.CopyToAsync(body);
    string? header = request.Headers[QrdxWebhook.SignatureHeader];

    try
    {
        var delivery = QrdxWebhook.ConstructEvent(body.ToArray(), header, secret);
        app.Logger.LogInformation("{Type} {Id}", delivery.Type, delivery.Id);
        return Results.NoContent();
    }
    catch (InvalidSignatureException error)
    {
        return Results.BadRequest(error.Message);
    }
});
```

`QrdxWebhook.Sign` writes a header for your own tests.

## Docs

- This package: https://qrdx.dev/docs/developers/sdks/dotnet
- The REST API: https://qrdx.dev/docs/developers/rest-api
- Webhooks: https://qrdx.dev/docs/webhooks

## Licence

MIT. The code is in [qrdxinc/qrdx](https://github.com/qrdxinc/qrdx/tree/main/sdks/dotnet).
