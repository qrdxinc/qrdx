using System.Text.Json;
using System.Text.Json.Serialization;

namespace Qrdx.Json;

/// <summary>Reads and writes a string-valued struct (such as <see cref="BodyPattern"/>) as a JSON string.</summary>
internal abstract class StringValueJsonConverter<T>(Func<string, T> create, Func<T, string> text) : JsonConverter<T>
    where T : struct
{
    public override T Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType != JsonTokenType.String)
        {
            throw new JsonException($"Expected a string for {typeof(T).Name}, got {reader.TokenType}.");
        }

        return create(reader.GetString()!);
    }

    public override void Write(Utf8JsonWriter writer, T value, JsonSerializerOptions options) =>
        writer.WriteStringValue(text(value));
}
