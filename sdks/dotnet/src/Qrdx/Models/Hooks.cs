using System.Text.Json;
using System.Text.Json.Serialization;

namespace Qrdx;

/// <summary>A webhook subscription. Its JSON names are snake_case, as the API writes them.</summary>
public record Hook
{
    /// <summary>The hook's id.</summary>
    [JsonPropertyName("id")]
    public required string Id { get; init; }

    /// <summary>Where events are posted; only the origin unless the caller manages hooks (<c>codes:write</c>).</summary>
    [JsonPropertyName("target_url")]
    public required string TargetUrl { get; init; }

    /// <summary>The events it gets.</summary>
    [JsonPropertyName("events")]
    public required IReadOnlyList<HookEvent> Events { get; init; }

    /// <summary>The event, when the subscription has exactly one.</summary>
    [JsonPropertyName("event")]
    public required HookEvent? Event { get; init; }

    /// <summary>Whether deliveries are sent.</summary>
    [JsonPropertyName("active")]
    public required bool Active { get; init; }

    /// <summary>When it was created.</summary>
    [JsonPropertyName("created_at")]
    public required DateTimeOffset CreatedAt { get; init; }
}

/// <summary>A new webhook subscription, with its signing secret (shown only now).</summary>
public sealed record CreatedHook : Hook
{
    /// <summary>The signing secret for <see cref="QrdxWebhook.Verify(string, string?, string, TimeSpan?, DateTimeOffset?)"/>. Store it: the API doesn't show it again.</summary>
    [JsonPropertyName("secret")]
    public required string Secret { get; init; }
}

/// <summary>A webhook delivery's body.</summary>
public sealed record WebhookEvent
{
    /// <summary>Unique per event.</summary>
    [JsonPropertyName("id")]
    public required string Id { get; init; }

    /// <summary>The event type.</summary>
    [JsonPropertyName("type")]
    public required HookEvent Type { get; init; }

    /// <summary>When the event happened.</summary>
    [JsonPropertyName("created_at")]
    public required DateTimeOffset CreatedAt { get; init; }

    /// <summary>The event's payload; the webhooks guide lists each type's fields.</summary>
    [JsonPropertyName("data")]
    public required JsonElement Data { get; init; }
}
