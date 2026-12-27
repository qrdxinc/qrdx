using System.Text.Json;
using Qrdx.Http;
using Qrdx.Json;

namespace Qrdx;

/// <summary>Old links on a code's custom domain that now open the code (<c>client.Aliases</c>).</summary>
public sealed class AliasesService
{
    private readonly ApiTransport _api;

    internal AliasesService(ApiTransport api) => _api = api;

    /// <summary>A code's path aliases (<c>GET /codes/{id}/aliases</c>).</summary>
    /// <param name="codeId">The code's id.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The aliases.</returns>
    public async Task<IReadOnlyList<PathAlias>> ListAsync(string codeId, CancellationToken cancellationToken = default)
    {
        var request = ApiRequest.Get("/codes/" + Paths.Segment(codeId) + "/aliases");
        var answer = await _api.SendAsync(request, QrdxJsonContext.Default.DataEnvelopeIReadOnlyListPathAlias, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>Adds an old path, or a whole old link on the code's domain, as an alias (<c>POST /codes/{id}/aliases</c>).</summary>
    /// <param name="codeId">The code's id.</param>
    /// <param name="path">The old path, such as <c>/r/abc</c>, or the whole old link on that domain.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The alias; adding one the code already has returns it again.</returns>
    public async Task<PathAlias> AddAsync(string codeId, string path, CancellationToken cancellationToken = default)
    {
        Check.NotNull(path);
        // Adding an alias the code already has answers with it, so a retry is safe
        var request = ApiRequest.Post(
            "/codes/" + Paths.Segment(codeId) + "/aliases",
            Paths.Json(new PathAliasInput(path), QrdxJsonContext.Default.PathAliasInput),
            retrySafe: true);
        var answer = await _api.SendAsync(request, QrdxJsonContext.Default.DataEnvelopePathAlias, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>Removes an alias (<c>DELETE /codes/{id}/aliases/{aliasId}</c>).</summary>
    /// <param name="codeId">The code's id.</param>
    /// <param name="aliasId">The alias's id.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The removed alias's id.</returns>
    public async Task<DeleteResult> DeleteAsync(string codeId, string aliasId, CancellationToken cancellationToken = default)
    {
        var request = ApiRequest.Delete("/codes/" + Paths.Segment(codeId) + "/aliases/" + Paths.Segment(aliasId));
        var answer = await _api.SendAsync(request, QrdxJsonContext.Default.DataEnvelopeDeleteResult, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }
}

/// <summary>Sales, sign-ups and other conversions credited to scans (<c>client.Conversions</c>, Business).</summary>
public sealed class ConversionsService
{
    private readonly ApiTransport _api;

    internal ConversionsService(ApiTransport api) => _api = api;

    /// <summary>
    /// Records a conversion (<c>POST /conversions</c>). The key is sent when the client has one; with only a
    /// <see cref="ConversionInput.Sid"/>, none is needed. It's retried only with your own <see cref="ConversionInput.Id"/>,
    /// which makes a repeat return the first one.
    /// </summary>
    /// <param name="conversion">The conversion.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The recorded conversion.</returns>
    public async Task<Conversion> CreateAsync(ConversionInput conversion, CancellationToken cancellationToken = default)
    {
        Check.NotNull(conversion);
        if (conversion.Sid is null && conversion.Code is null)
        {
            throw new ArgumentException("Send the scan's Sid, or the code id as Code.", nameof(conversion));
        }

        var request = new ApiRequest(HttpMethod.Post, "/conversions")
        {
            Body = Paths.Json(conversion, QrdxJsonContext.Default.ConversionInput),
            Key = KeyUse.Optional,
            RetrySafe = conversion.Id is not null,
        };
        return await _api.SendAsync(request, QrdxJsonContext.Default.Conversion, cancellationToken).ConfigureAwait(false);
    }
}

/// <summary>Webhook subscriptions (<c>client.Hooks</c>, Business). Check deliveries with <see cref="QrdxWebhook"/>.</summary>
public sealed class HooksService
{
    private readonly ApiTransport _api;

    internal HooksService(ApiTransport api) => _api = api;

    /// <summary>The workspace's subscriptions (<c>GET /hooks</c>).</summary>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The subscriptions.</returns>
    public async Task<IReadOnlyList<Hook>> ListAsync(CancellationToken cancellationToken = default)
    {
        var answer = await _api.SendAsync(ApiRequest.Get("/hooks"), QrdxJsonContext.Default.DataEnvelopeIReadOnlyListHook, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>Subscribes a URL to events (<c>POST /hooks</c>). The answer's <see cref="CreatedHook.Secret"/> is shown only once.</summary>
    /// <param name="targetUrl">Where events are posted.</param>
    /// <param name="events">One to five events.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The subscription and its signing secret.</returns>
    public async Task<CreatedHook> CreateAsync(string targetUrl, IEnumerable<HookEvent> events, CancellationToken cancellationToken = default)
    {
        Check.NotNull(targetUrl);
        Check.NotNull(events);
        var list = events.ToList();
        if (list.Count == 0)
        {
            throw new ArgumentException("Subscribe to at least one event.", nameof(events));
        }

        // Not retried: a second try could subscribe the URL twice
        var request = ApiRequest.Post("/hooks", Paths.Json(new HookInput(targetUrl, list), QrdxJsonContext.Default.HookInput), retrySafe: false);
        return await _api.SendAsync(request, QrdxJsonContext.Default.CreatedHook, cancellationToken).ConfigureAwait(false);
    }

    /// <summary>A subscription (<c>GET /hooks/{id}</c>).</summary>
    /// <param name="id">The hook's id.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The subscription.</returns>
    public async Task<Hook> GetAsync(string id, CancellationToken cancellationToken = default)
    {
        var answer = await _api.SendAsync(ApiRequest.Get("/hooks/" + Paths.Segment(id)), QrdxJsonContext.Default.DataEnvelopeHook, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>Unsubscribes (<c>DELETE /hooks/{id}</c>).</summary>
    /// <param name="id">The hook's id.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>A task that ends when the hook is gone.</returns>
    public async Task DeleteAsync(string id, CancellationToken cancellationToken = default) =>
        await _api.SendAsync(ApiRequest.Delete("/hooks/" + Paths.Segment(id)), cancellationToken).ConfigureAwait(false);

    /// <summary>Sample deliveries of an event, from the workspace's latest data (<c>GET /hooks/sample</c>).</summary>
    /// <param name="hookEvent">The event.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The samples.</returns>
    public async Task<IReadOnlyList<WebhookEvent>> SamplesAsync(HookEvent hookEvent, CancellationToken cancellationToken = default)
    {
        var request = ApiRequest.Get("/hooks/sample");
        request.Query.Add("event", hookEvent.Value);
        return await _api.SendAsync(request, QrdxJsonContext.Default.IReadOnlyListWebhookEvent, cancellationToken).ConfigureAwait(false);
    }

    /// <summary>Sample payloads for a named Zapier or Make trigger.</summary>
    public async Task<IReadOnlyList<WebhookEvent>> TriggerSamplesAsync(string trigger, CancellationToken cancellationToken = default) =>
        await _api.SendAsync(ApiRequest.Get("/hooks/triggers/" + Paths.Segment(trigger)), QrdxJsonContext.Default.IReadOnlyListWebhookEvent, cancellationToken).ConfigureAwait(false);

    /// <summary>Subscribes a URL to one named trigger. The answer's <see cref="CreatedHook.Secret"/> is shown only once.</summary>
    public async Task<CreatedHook> SubscribeTriggerAsync(string trigger, string targetUrl, CancellationToken cancellationToken = default)
    {
        Check.NotNull(targetUrl);
        if (targetUrl.Length == 0)
        {
            throw new ArgumentException("Subscribe with a target URL.", nameof(targetUrl));
        }

        var request = ApiRequest.Post("/hooks/triggers/" + Paths.Segment(trigger), Paths.Json(new TriggerInput(targetUrl), QrdxJsonContext.Default.TriggerInput), retrySafe: false);
        return await _api.SendAsync(request, QrdxJsonContext.Default.CreatedHook, cancellationToken).ConfigureAwait(false);
    }

    /// <summary>Unsubscribes a named trigger.</summary>
    public async Task UnsubscribeTriggerAsync(string trigger, string id, CancellationToken cancellationToken = default) =>
        await _api.SendAsync(ApiRequest.Delete("/hooks/triggers/" + Paths.Segment(trigger) + "/" + Paths.Segment(id)), cancellationToken).ConfigureAwait(false);
}

/// <summary>Zapier and Make actions (<c>client.Actions</c>).</summary>
public sealed class ActionsService
{
    private readonly ApiTransport _api;

    internal ActionsService(ApiTransport api) => _api = api;

    /// <summary>Runs one named action (<c>POST /actions/{action}</c>).</summary>
    public async Task<JsonElement> RunAsync(string action, ActionInput body, CancellationToken cancellationToken = default)
    {
        Check.NotNull(body);
        var request = ApiRequest.Post("/actions/" + Paths.Segment(action), Paths.Json(body, QrdxJsonContext.Default.ActionInput), retrySafe: false);
        var answer = await _api.SendAsync(request, QrdxJsonContext.Default.DataEnvelopeJsonElement, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }
}

/// <summary>Saved designs (<c>client.Themes</c>).</summary>
public sealed class ThemesService
{
    private readonly ApiTransport _api;

    internal ThemesService(ApiTransport api) => _api = api;

    /// <summary>The workspace's themes (<c>GET /themes</c>).</summary>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The themes.</returns>
    public async Task<IReadOnlyList<Theme>> ListAsync(CancellationToken cancellationToken = default)
    {
        var answer = await _api.SendAsync(ApiRequest.Get("/themes"), QrdxJsonContext.Default.DataEnvelopeIReadOnlyListTheme, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>A theme (<c>GET /themes/{themeId}</c>).</summary>
    /// <param name="id">The theme's id.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The theme.</returns>
    public async Task<Theme> GetAsync(string id, CancellationToken cancellationToken = default)
    {
        var answer = await _api.SendAsync(ApiRequest.Get("/themes/" + Paths.Segment(id)), QrdxJsonContext.Default.DataEnvelopeTheme, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>The workspace Brand Kit (<c>GET /brand-kit</c>).</summary>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The Brand Kit.</returns>
    public async Task<BrandKit> BrandKitAsync(CancellationToken cancellationToken = default)
    {
        var answer = await _api.SendAsync(ApiRequest.Get("/brand-kit"), QrdxJsonContext.Default.DataEnvelopeBrandKit, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }
}

/// <summary>Community frames, themes, collections, page templates and kits (<c>client.Community</c>). These calls never send your key.</summary>
public sealed class CommunityService
{
    private readonly ApiTransport _api;

    internal CommunityService(ApiTransport api) => _api = api;

    /// <summary>One page of published items (<c>GET /community/items</c>).</summary>
    /// <param name="options">Filters and the page.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The page, with its <see cref="Page{T}.Notice"/>.</returns>
    public async Task<Page<CommunityItem>> ListAsync(CommunityListOptions? options = null, CancellationToken cancellationToken = default)
    {
        var request = new ApiRequest(HttpMethod.Get, "/community/items") { Key = KeyUse.None, RetrySafe = true };
        request.Query
            .Add("type", options?.Type?.Value)
            .Add("q", options?.Query)
            .Add("tag", options?.Tag)
            .Add("limit", options?.Limit)
            .Add("offset", options?.Offset);
        var page = await _api.SendAsync(request, QrdxJsonContext.Default.ListEnvelopeCommunityItem, cancellationToken).ConfigureAwait(false);
        return page.ToPage();
    }

    /// <summary>Every item that matches, fetched a page at a time (50 a page unless <see cref="CommunityListOptions.Limit"/> says otherwise).</summary>
    /// <param name="options">Filters; <see cref="CommunityListOptions.Offset"/> is where to start.</param>
    /// <param name="cancellationToken">Stops the walk.</param>
    /// <returns>The items.</returns>
    public IAsyncEnumerable<CommunityItem> ListAllAsync(CommunityListOptions? options = null, CancellationToken cancellationToken = default)
    {
        var filters = (options ?? new CommunityListOptions()) with { Limit = options?.Limit ?? 50 };
        return Paging.AllAsync(
            options?.Offset ?? 0,
            (offset, token) => ListAsync(filters with { Offset = offset }, token),
            cancellationToken);
    }

    /// <summary>An item with its design (<c>GET /community/items/{id}</c>).</summary>
    /// <param name="id">The item's id, such as <c>theme:bistro-ink</c>.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The item.</returns>
    public async Task<CommunityItemDetail> GetAsync(string id, CancellationToken cancellationToken = default)
    {
        var request = new ApiRequest(HttpMethod.Get, "/community/items/" + Paths.Segment(id)) { Key = KeyUse.None, RetrySafe = true };
        var answer = await _api.SendAsync(request, QrdxJsonContext.Default.DataEnvelopeCommunityItemDetail, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }
}

/// <summary>AI art QR codes (<c>client.Art</c>). A call can take a minute, so it waits at least 90 seconds.</summary>
public sealed class ArtService
{
    // Art takes up to a minute: give it longer than the default timeout
    private static readonly TimeSpan ArtTimeout = TimeSpan.FromSeconds(90);

    private readonly ApiTransport _api;

    internal ArtService(ApiTransport api) => _api = api;

    /// <summary>Makes AI art (<c>POST /art</c>) and returns it as JSON, with the remaining allowance.</summary>
    /// <param name="request">The art to make.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The image as a data URL, and the allowance.</returns>
    public async Task<ArtResult> CreateAsync(ArtRequest request, CancellationToken cancellationToken = default) =>
        await _api.SendAsync(Request(request, png: false), QrdxJsonContext.Default.ArtResult, cancellationToken).ConfigureAwait(false);

    /// <summary>Makes AI art (<c>POST /art?format=png</c>) and returns the PNG's bytes.</summary>
    /// <param name="request">The art to make.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The PNG.</returns>
    public async Task<QrdxImage> CreatePngAsync(ArtRequest request, CancellationToken cancellationToken = default) =>
        await _api.SendForImageAsync(Request(request, png: true), cancellationToken).ConfigureAwait(false);

    private static ApiRequest Request(ArtRequest art, bool png)
    {
        Check.NotNull(art);
        if (art.Text is null && art.Code is null)
        {
            throw new ArgumentException("Art needs Text or Code.", nameof(art));
        }

        // A failed art call uses no credit, so a 5xx can be retried
        var request = new ApiRequest(HttpMethod.Post, "/art")
        {
            Body = Paths.Json(art, QrdxJsonContext.Default.ArtRequest),
            RetrySafe = true,
            MinimumTimeout = ArtTimeout,
        };
        if (png)
        {
            request.Query.Add("format", "png");
        }

        return request;
    }
}
