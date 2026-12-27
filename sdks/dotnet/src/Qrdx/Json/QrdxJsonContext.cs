using System.Text.Json.Serialization;

namespace Qrdx.Json;

/// <summary><c>{ "data": … }</c>, the API's usual answer.</summary>
internal sealed record DataEnvelope<T>
{
    public required T Data { get; init; }
}

/// <summary><c>{ "data": [ … ], "pagination": { … } }</c>, a page of a list.</summary>
internal sealed record ListEnvelope<T>
{
    public required IReadOnlyList<T> Data { get; init; }

    public required Pagination Pagination { get; init; }

    public string? Notice { get; init; }

    public Page<T> ToPage() => new()
    {
        Data = Data,
        Total = Pagination.Total,
        Limit = Pagination.Limit,
        Offset = Pagination.Offset,
        Notice = Notice,
    };
}

internal sealed record Pagination
{
    public required int Total { get; init; }

    public required int Limit { get; init; }

    public required int Offset { get; init; }
}

internal sealed record PathAliasInput(string Path);

internal sealed record HookInput(
    [property: JsonPropertyName("target_url")] string TargetUrl,
    [property: JsonPropertyName("events")] IReadOnlyList<HookEvent> Events);

internal sealed record TriggerInput(
    [property: JsonPropertyName("target_url")] string TargetUrl);

/// <summary>
/// Every type the client reads or writes, compiled ahead of time: no reflection at run time, so the
/// library trims and runs under Native AOT. Properties are the API's camelCase (Hook and WebhookEvent
/// name theirs); nulls aren't sent; a required field the API leaves out, or a null where the API
/// promises a value, fails loudly as a <see cref="QrdxDecodeException"/>.
/// </summary>
[JsonSourceGenerationOptions(
    PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    RespectNullableAnnotations = true)]
[JsonSerializable(typeof(Style))]
[JsonSerializable(typeof(CodeInput))]
[JsonSerializable(typeof(IReadOnlyList<CodeInput>))]
[JsonSerializable(typeof(CodeUpdate))]
[JsonSerializable(typeof(PathAliasInput))]
[JsonSerializable(typeof(ConversionInput))]
[JsonSerializable(typeof(HookInput))]
[JsonSerializable(typeof(TriggerInput))]
[JsonSerializable(typeof(ActionInput))]
[JsonSerializable(typeof(System.Text.Json.JsonElement))]
[JsonSerializable(typeof(DataEnvelope<System.Text.Json.JsonElement>))]
[JsonSerializable(typeof(BarcodeRenderRequest))]
[JsonSerializable(typeof(BarcodeInput))]
[JsonSerializable(typeof(BarcodeUpdate))]
[JsonSerializable(typeof(ArtRequest))]
[JsonSerializable(typeof(DataEnvelope<Code>))]
[JsonSerializable(typeof(DataEnvelope<IReadOnlyList<Code>>))]
[JsonSerializable(typeof(DataEnvelope<IReadOnlyList<CodeSummary>>))]
[JsonSerializable(typeof(DataEnvelope<DeleteResult>))]
[JsonSerializable(typeof(DataEnvelope<ScanAnalytics>))]
[JsonSerializable(typeof(DataEnvelope<HealthReport>))]
[JsonSerializable(typeof(DataEnvelope<PathAlias>))]
[JsonSerializable(typeof(DataEnvelope<IReadOnlyList<PathAlias>>))]
[JsonSerializable(typeof(DataEnvelope<Hook>))]
[JsonSerializable(typeof(DataEnvelope<IReadOnlyList<Hook>>))]
[JsonSerializable(typeof(DataEnvelope<Profile>))]
[JsonSerializable(typeof(DataEnvelope<Theme>))]
[JsonSerializable(typeof(DataEnvelope<IReadOnlyList<Theme>>))]
[JsonSerializable(typeof(DataEnvelope<BrandKit>))]
[JsonSerializable(typeof(DataEnvelope<Barcode>))]
[JsonSerializable(typeof(DataEnvelope<CommunityItemDetail>))]
[JsonSerializable(typeof(ListEnvelope<Code>))]
[JsonSerializable(typeof(ListEnvelope<Barcode>))]
[JsonSerializable(typeof(ListEnvelope<CommunityItem>))]
[JsonSerializable(typeof(Conversion))]
[JsonSerializable(typeof(CreatedHook))]
[JsonSerializable(typeof(IReadOnlyList<WebhookEvent>))]
[JsonSerializable(typeof(WebhookEvent))]
[JsonSerializable(typeof(ArtResult))]
internal sealed partial class QrdxJsonContext : JsonSerializerContext;
