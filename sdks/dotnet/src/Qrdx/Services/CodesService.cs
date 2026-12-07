using System.Runtime.CompilerServices;
using Qrdx.Http;
using Qrdx.Json;

namespace Qrdx;

/// <summary>Dynamic QR codes and their scans (<c>client.Codes</c>).</summary>
public sealed class CodesService
{
    private readonly ApiTransport _api;

    internal CodesService(ApiTransport api) => _api = api;

    /// <summary>One page of the workspace's codes (<c>GET /codes</c>).</summary>
    /// <param name="options">Filters and the page.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The page.</returns>
    public async Task<Page<Code>> ListAsync(CodeListOptions? options = null, CancellationToken cancellationToken = default)
    {
        var request = ApiRequest.Get("/codes");
        request.Query
            .Add("status", options?.Status?.Value)
            .Add("q", options?.Query)
            .Add("limit", options?.Limit)
            .Add("offset", options?.Offset);
        var page = await _api.SendAsync(request, QrdxJsonContext.Default.ListEnvelopeCode, cancellationToken).ConfigureAwait(false);
        return page.ToPage();
    }

    /// <summary>Every code that matches, fetched a page at a time (100 a page unless <see cref="CodeListOptions.Limit"/> says otherwise).</summary>
    /// <param name="options">Filters; <see cref="CodeListOptions.Offset"/> is where to start.</param>
    /// <param name="cancellationToken">Stops the walk.</param>
    /// <returns>The codes.</returns>
    public IAsyncEnumerable<Code> ListAllAsync(CodeListOptions? options = null, CancellationToken cancellationToken = default)
    {
        var filters = (options ?? new CodeListOptions()) with { Limit = options?.Limit ?? 100 };
        return Paging.AllAsync(
            options?.Offset ?? 0,
            (offset, token) => ListAsync(filters with { Offset = offset }, token),
            cancellationToken);
    }

    /// <summary>
    /// Creates a dynamic code (<c>POST /codes</c>). It sends an <c>Idempotency-Key</c>, so a retry after a
    /// timeout returns the code the first try made instead of making a second one.
    /// </summary>
    /// <param name="code">The code.</param>
    /// <param name="options">The idempotency key, when you keep your own.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The new code.</returns>
    public async Task<Code> CreateAsync(CodeInput code, CreateCodeOptions? options = null, CancellationToken cancellationToken = default)
    {
        Check.NotNull(code);
        var request = Create(Paths.Json(code, QrdxJsonContext.Default.CodeInput), options, minimal: false);
        var answer = await _api.SendAsync(request, QrdxJsonContext.Default.DataEnvelopeCode, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>Creates up to 1,000 codes at once (Pro), all or nothing.</summary>
    /// <param name="codes">The codes.</param>
    /// <param name="options">The idempotency key, when you keep your own.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The new codes, in order.</returns>
    public async Task<IReadOnlyList<Code>> CreateManyAsync(IEnumerable<CodeInput> codes, CreateCodeOptions? options = null, CancellationToken cancellationToken = default)
    {
        var request = Create(Batch(codes), options, minimal: false);
        var answer = await _api.SendAsync(request, QrdxJsonContext.Default.DataEnvelopeIReadOnlyListCode, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>
    /// Creates up to 1,000 codes at once and gets each back without its design (<c>Prefer: return=minimal</c>):
    /// smaller answers for large batches.
    /// </summary>
    /// <param name="codes">The codes.</param>
    /// <param name="options">The idempotency key, when you keep your own.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The new codes' ids, links, destinations, titles, statuses and creation times, in order.</returns>
    public async Task<IReadOnlyList<CodeSummary>> CreateManyMinimalAsync(IEnumerable<CodeInput> codes, CreateCodeOptions? options = null, CancellationToken cancellationToken = default)
    {
        var request = Create(Batch(codes), options, minimal: true);
        var answer = await _api.SendAsync(request, QrdxJsonContext.Default.DataEnvelopeIReadOnlyListCodeSummary, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>A code (<c>GET /codes/{id}</c>).</summary>
    /// <param name="id">The code's id.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The code.</returns>
    public async Task<Code> GetAsync(string id, CancellationToken cancellationToken = default)
    {
        var request = ApiRequest.Get("/codes/" + Paths.Segment(id));
        var answer = await _api.SendAsync(request, QrdxJsonContext.Default.DataEnvelopeCode, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>Changes a code (<c>PATCH /codes/{id}</c>): only the fields you set are sent.</summary>
    /// <param name="id">The code's id.</param>
    /// <param name="update">The changes.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The code after the change.</returns>
    public async Task<Code> UpdateAsync(string id, CodeUpdate update, CancellationToken cancellationToken = default)
    {
        Check.NotNull(update);
        var body = Paths.Json(update, QrdxJsonContext.Default.CodeUpdate);
        if (body.Length <= 2)
        {
            throw new ArgumentException("The update has no field to change.", nameof(update));
        }

        var request = ApiRequest.Patch("/codes/" + Paths.Segment(id), body);
        var answer = await _api.SendAsync(request, QrdxJsonContext.Default.DataEnvelopeCode, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>Deletes a code (<c>DELETE /codes/{id}</c>); its short link stops working.</summary>
    /// <param name="id">The code's id.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The deleted code's id.</returns>
    public async Task<DeleteResult> DeleteAsync(string id, CancellationToken cancellationToken = default)
    {
        var request = ApiRequest.Delete("/codes/" + Paths.Segment(id));
        var answer = await _api.SendAsync(request, QrdxJsonContext.Default.DataEnvelopeDeleteResult, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>A code's scan analytics (<c>GET /codes/{id}/scans</c>).</summary>
    /// <param name="id">The code's id.</param>
    /// <param name="options">The range, and individual scans to include.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The analytics.</returns>
    public async Task<ScanAnalytics> ScansAsync(string id, ScanOptions? options = null, CancellationToken cancellationToken = default)
    {
        var request = ApiRequest.Get("/codes/" + Paths.Segment(id) + "/scans");
        request.Query
            .Add("range", options?.Range?.Value)
            .Add("limit", options?.Limit)
            .Add("before", options?.Before);
        var answer = await _api.SendAsync(request, QrdxJsonContext.Default.DataEnvelopeScanAnalytics, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>Every individual scan in a range, newest first, following <see cref="ScanAnalytics.NextBefore"/>.</summary>
    /// <param name="id">The code's id.</param>
    /// <param name="range">The range (30 days by default).</param>
    /// <param name="pageSize">Scans per request, 1 to 500.</param>
    /// <param name="cancellationToken">Stops the walk.</param>
    /// <returns>The scans.</returns>
    public IAsyncEnumerable<ScanEvent> ScanEventsAsync(string id, ScanRange? range = null, int pageSize = 500, CancellationToken cancellationToken = default)
    {
        _ = Paths.Segment(id);
        if (pageSize is < 1 or > 500)
        {
            throw new ArgumentOutOfRangeException(nameof(pageSize), pageSize, "Between 1 and 500.");
        }

        return ScanEvents(id, range, pageSize, cancellationToken);
    }

    private async IAsyncEnumerable<ScanEvent> ScanEvents(string id, ScanRange? range, int pageSize, [EnumeratorCancellation] CancellationToken cancellationToken)
    {
        string? before = null;
        while (true)
        {
            var page = await ScansAsync(id, new ScanOptions { Range = range, Limit = pageSize, Before = before }, cancellationToken).ConfigureAwait(false);
            foreach (var scan in page.Events ?? [])
            {
                yield return scan;
            }

            if (page.NextBefore is null || page.Events is not { Count: > 0 })
            {
                yield break;
            }

            before = page.NextBefore;
        }
    }

    private static byte[] Batch(IEnumerable<CodeInput> codes)
    {
        Check.NotNull(codes);
        var list = codes.ToList();
        if (list.Count == 0)
        {
            throw new ArgumentException("Send at least one code.", nameof(codes));
        }

        return Paths.Json<IReadOnlyList<CodeInput>>(list, QrdxJsonContext.Default.IReadOnlyListCodeInput);
    }

    private static ApiRequest Create(byte[] body, CreateCodeOptions? options, bool minimal)
    {
        // A key per call, reused by its retries, so a retry never creates codes twice
        var request = ApiRequest.Post("/codes", body, retrySafe: true);
        request.Headers["Idempotency-Key"] = options?.IdempotencyKey ?? Guid.NewGuid().ToString();
        if (minimal)
        {
            request.Headers["Prefer"] = "return=minimal";
        }

        return request;
    }
}
