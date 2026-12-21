using System.Text.Json;
using System.Text.Json.Serialization;

namespace Qrdx;

/// <summary>
/// An update field that can be left alone, set, or cleared. Left out (the default), it isn't sent;
/// set to a value, it's sent; set to <see langword="null"/>, it's sent as JSON <c>null</c>, which clears it.
/// </summary>
/// <example><code>new CodeUpdate { Title = null }     // clears the title
/// new CodeUpdate { Title = "Menu" }   // sets it
/// new CodeUpdate { Archived = true }  // leaves it alone</code></example>
/// <typeparam name="T">The field's type.</typeparam>
public readonly struct Omittable<T> : IEquatable<Omittable<T>>
{
    /// <summary>An omittable that holds <paramref name="value"/>.</summary>
    /// <param name="value">The value, which may be <see langword="null"/>.</param>
    public Omittable(T value)
    {
        Value = value;
        HasValue = true;
    }

    /// <summary>Whether a value (including <see langword="null"/>) was given.</summary>
    public bool HasValue { get; }

    /// <summary>The value, when <see cref="HasValue"/> is true.</summary>
    public T Value { get; }

    /// <summary>An omittable that holds <paramref name="value"/>.</summary>
    /// <param name="value">The value, which may be <see langword="null"/>.</param>
    public static implicit operator Omittable<T>(T value) => new(value);

    /// <inheritdoc/>
    public bool Equals(Omittable<T> other) =>
        HasValue == other.HasValue && EqualityComparer<T>.Default.Equals(Value, other.Value);

    /// <inheritdoc/>
    public override bool Equals(object? obj) => obj is Omittable<T> other && Equals(other);

    /// <inheritdoc/>
    public override int GetHashCode() => HasValue ? EqualityComparer<T>.Default.GetHashCode(Value!) * 31 + 1 : 0;

    /// <inheritdoc/>
    public override string ToString() => HasValue ? Value?.ToString() ?? "null" : "(not set)";

    /// <summary>Whether two omittables hold the same value, or are both unset.</summary>
    /// <param name="left">One omittable.</param>
    /// <param name="right">The other.</param>
    /// <returns>True when they are equal.</returns>
    public static bool operator ==(Omittable<T> left, Omittable<T> right) => left.Equals(right);

    /// <summary>Whether two omittables differ.</summary>
    /// <param name="left">One omittable.</param>
    /// <param name="right">The other.</param>
    /// <returns>True when they differ.</returns>
    public static bool operator !=(Omittable<T> left, Omittable<T> right) => !left.Equals(right);
}

/// <summary>Writes an <see cref="Omittable{T}"/> of a string as the string or <c>null</c>; unset ones are skipped by their property's <c>JsonIgnore</c>.</summary>
internal sealed class OmittableStringJsonConverter : JsonConverter<Omittable<string?>>
{
    public override Omittable<string?> Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        reader.TokenType switch
        {
            JsonTokenType.Null => new Omittable<string?>(null),
            JsonTokenType.String => new Omittable<string?>(reader.GetString()),
            _ => throw new JsonException($"Expected a string or null, got {reader.TokenType}."),
        };

    public override void Write(Utf8JsonWriter writer, Omittable<string?> value, JsonSerializerOptions options)
    {
        if (value.Value is null)
        {
            writer.WriteNullValue();
        }
        else
        {
            writer.WriteStringValue(value.Value);
        }
    }

    // Null reaches Read, so a JSON null becomes a set-to-null omittable
    public override bool HandleNull => true;
}

/// <summary>Writes an <see cref="Omittable{T}"/> of a <see cref="LinkPreview"/> as the object or <c>null</c>; unset ones are skipped by their property's <c>JsonIgnore</c>.</summary>
internal sealed class OmittableLinkPreviewJsonConverter : JsonConverter<Omittable<LinkPreview?>>
{
    public override Omittable<LinkPreview?> Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.Null)
        {
            return new Omittable<LinkPreview?>(null);
        }

        if (reader.TokenType != JsonTokenType.StartObject)
        {
            throw new JsonException($"Expected an object or null, got {reader.TokenType}.");
        }

        string? title = null;
        string? description = null;
        string? image = null;
        while (reader.Read() && reader.TokenType != JsonTokenType.EndObject)
        {
            var name = reader.GetString();
            reader.Read();
            if (reader.TokenType is JsonTokenType.StartObject or JsonTokenType.StartArray)
            {
                reader.Skip();
                continue;
            }

            var value = reader.TokenType == JsonTokenType.Null ? null : reader.GetString();
            switch (name)
            {
                case "title":
                    title = value;
                    break;
                case "description":
                    description = value;
                    break;
                case "image":
                    image = value;
                    break;
            }
        }

        return new Omittable<LinkPreview?>(new LinkPreview { Title = title, Description = description, Image = image });
    }

    public override void Write(Utf8JsonWriter writer, Omittable<LinkPreview?> value, JsonSerializerOptions options)
    {
        if (value.Value is not { } preview)
        {
            writer.WriteNullValue();
            return;
        }

        writer.WriteStartObject();
        writer.WriteString("title", preview.Title);
        writer.WriteString("description", preview.Description);
        writer.WriteString("image", preview.Image);
        writer.WriteEndObject();
    }

    // Null reaches Read, so a JSON null becomes a set-to-null omittable
    public override bool HandleNull => true;
}
