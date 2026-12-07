using Qrdx.Http;
using Qrdx.Json;

namespace Qrdx;

/// <summary>Barcodes: drawn on the fly with no key, or saved to the workspace (<c>client.Barcodes</c>).</summary>
public sealed class BarcodesService
{
    private readonly ApiTransport _api;

    internal BarcodesService(ApiTransport api) => _api = api;

    /// <summary>Draws a barcode (<c>GET /barcode</c>). No key is sent.</summary>
    /// <param name="request">The barcode.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The image and its content type.</returns>
    public async Task<QrdxImage> RenderAsync(BarcodeRenderRequest request, CancellationToken cancellationToken = default)
    {
        Check.NotNull(request);
        var call = new ApiRequest(HttpMethod.Get, "/barcode") { Key = KeyUse.None, RetrySafe = true };
        call.Query
            .Add("format", request.Format.Value)
            .Add("data", request.Data)
            .Add("type", request.Type?.Value)
            .Add("fg", request.Fg)
            .Add("bg", request.Bg)
            .Add("scale", request.Scale)
            .Add("height", request.Height)
            .Add("quietZone", request.QuietZone)
            .Add("text", request.Text)
            .Add("rotate", request.Rotate);
        return await _api.SendForImageAsync(call, cancellationToken).ConfigureAwait(false);
    }

    /// <summary>Draws a barcode from a JSON body (<c>POST /barcode</c>). No key is sent.</summary>
    /// <param name="request">The barcode.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The image and its content type.</returns>
    public async Task<QrdxImage> RenderPostAsync(BarcodeRenderRequest request, CancellationToken cancellationToken = default)
    {
        Check.NotNull(request);
        var call = new ApiRequest(HttpMethod.Post, "/barcode")
        {
            Body = Paths.Json(request, QrdxJsonContext.Default.BarcodeRenderRequest),
            Key = KeyUse.None,
            RetrySafe = true,
        };
        return await _api.SendForImageAsync(call, cancellationToken).ConfigureAwait(false);
    }

    /// <summary>One page of saved barcodes (<c>GET /barcodes</c>).</summary>
    /// <param name="options">Filters and the page.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The page.</returns>
    public async Task<Page<Barcode>> ListAsync(BarcodeListOptions? options = null, CancellationToken cancellationToken = default)
    {
        var request = ApiRequest.Get("/barcodes");
        request.Query
            .Add("status", options?.Status?.Value)
            .Add("q", options?.Query)
            .Add("format", options?.Format?.Value)
            .Add("folderId", options?.FolderId)
            .Add("limit", options?.Limit)
            .Add("offset", options?.Offset);
        var page = await _api.SendAsync(request, QrdxJsonContext.Default.ListEnvelopeBarcode, cancellationToken).ConfigureAwait(false);
        return page.ToPage();
    }

    /// <summary>Every saved barcode that matches, fetched a page at a time (100 a page unless <see cref="BarcodeListOptions.Limit"/> says otherwise).</summary>
    /// <param name="options">Filters; <see cref="BarcodeListOptions.Offset"/> is where to start.</param>
    /// <param name="cancellationToken">Stops the walk.</param>
    /// <returns>The barcodes.</returns>
    public IAsyncEnumerable<Barcode> ListAllAsync(BarcodeListOptions? options = null, CancellationToken cancellationToken = default)
    {
        var filters = (options ?? new BarcodeListOptions()) with { Limit = options?.Limit ?? 100 };
        return Paging.AllAsync(
            options?.Offset ?? 0,
            (offset, token) => ListAsync(filters with { Offset = offset }, token),
            cancellationToken);
    }

    /// <summary>Saves a barcode (<c>POST /barcodes</c>). Not retried, so a timeout never saves it twice.</summary>
    /// <param name="barcode">The barcode.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The saved barcode.</returns>
    public async Task<Barcode> CreateAsync(BarcodeInput barcode, CancellationToken cancellationToken = default)
    {
        Check.NotNull(barcode);
        var request = ApiRequest.Post("/barcodes", Paths.Json(barcode, QrdxJsonContext.Default.BarcodeInput), retrySafe: false);
        var answer = await _api.SendAsync(request, QrdxJsonContext.Default.DataEnvelopeBarcode, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>A saved barcode (<c>GET /barcodes/{id}</c>).</summary>
    /// <param name="id">The barcode's id.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The barcode.</returns>
    public async Task<Barcode> GetAsync(string id, CancellationToken cancellationToken = default)
    {
        var answer = await _api.SendAsync(ApiRequest.Get("/barcodes/" + Paths.Segment(id)), QrdxJsonContext.Default.DataEnvelopeBarcode, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>Changes a saved barcode (<c>PATCH /barcodes/{id}</c>): only the fields you set are sent.</summary>
    /// <param name="id">The barcode's id.</param>
    /// <param name="update">The changes.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The barcode after the change.</returns>
    public async Task<Barcode> UpdateAsync(string id, BarcodeUpdate update, CancellationToken cancellationToken = default)
    {
        Check.NotNull(update);
        var body = Paths.Json(update, QrdxJsonContext.Default.BarcodeUpdate);
        if (body.Length <= 2)
        {
            throw new ArgumentException("The update has no field to change.", nameof(update));
        }

        var answer = await _api.SendAsync(ApiRequest.Patch("/barcodes/" + Paths.Segment(id), body), QrdxJsonContext.Default.DataEnvelopeBarcode, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>Moves a saved barcode to the trash, or deletes it from there (<c>DELETE /barcodes/{id}</c>).</summary>
    /// <param name="id">The barcode's id.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The barcode's id, and whether it went to the trash.</returns>
    public async Task<DeleteResult> DeleteAsync(string id, CancellationToken cancellationToken = default)
    {
        var answer = await _api.SendAsync(ApiRequest.Delete("/barcodes/" + Paths.Segment(id)), QrdxJsonContext.Default.DataEnvelopeDeleteResult, cancellationToken).ConfigureAwait(false);
        return answer.Data;
    }

    /// <summary>A saved barcode's image (<c>GET /barcodes/{id}/image</c>).</summary>
    /// <param name="id">The barcode's id.</param>
    /// <param name="options">The format and scale.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The image and its content type.</returns>
    public async Task<QrdxImage> ImageAsync(string id, BarcodeImageOptions? options = null, CancellationToken cancellationToken = default)
    {
        var request = ApiRequest.Get("/barcodes/" + Paths.Segment(id) + "/image");
        request.Query
            .Add("type", options?.Type?.Value)
            .Add("scale", options?.Scale);
        return await _api.SendForImageAsync(request, cancellationToken).ConfigureAwait(false);
    }
}
