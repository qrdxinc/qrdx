using System.Text.Json;
using System.Text.Json.Serialization;

namespace Qrdx.Json;

/// <summary>
/// Reads a paint by its JSON shape (a string, or an object's <c>type</c>) and writes it back the same
/// way. Written by hand, without reflection, so it trims and compiles ahead of time.
/// </summary>
internal sealed class PaintJsonConverter : JsonConverter<Paint>
{
    public override Paint Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.String)
        {
            return new CssColor(reader.GetString()!);
        }

        if (reader.TokenType != JsonTokenType.StartObject)
        {
            throw new JsonException($"A paint is a colour string or an object, not {reader.TokenType}.");
        }

        var paint = JsonElement.ParseValue(ref reader);
        var type = paint.TryGetProperty("type", out var typeValue) && typeValue.ValueKind == JsonValueKind.String
            ? typeValue.GetString()
            : null;
        return type switch
        {
            "solid" => new SolidColor(RequiredString(paint, "color")),
            "linear" => new LinearGradient { Stops = Stops(paint), Angle = OptionalNumber(paint, "angle") },
            "radial" => new RadialGradient { Stops = Stops(paint) },
            "angular" => new AngularGradient { Stops = Stops(paint), Angle = OptionalNumber(paint, "angle") },
            "image" => new ImagePaint
            {
                Src = RequiredString(paint, "src"),
                Fit = OptionalString(paint, "fit") is { } fit ? new ImageFit(fit) : (ImageFit?)null,
                Scale = OptionalNumber(paint, "scale"),
                Position = OptionalString(paint, "position") is { } position ? new ImagePosition(position) : (ImagePosition?)null,
                Opacity = OptionalNumber(paint, "opacity"),
                Underlay = OptionalString(paint, "underlay"),
            },
            "palette" => new PalettePaint
            {
                Colors = Colors(paint),
                Mode = OptionalString(paint, "mode") is { } mode ? new PaletteMode(mode) : (PaletteMode?)null,
                Seed = OptionalNumber(paint, "seed") is { } seed ? checked((int)seed) : null,
            },
            _ => new UnknownPaint(paint),
        };
    }

    public override void Write(Utf8JsonWriter writer, Paint value, JsonSerializerOptions options)
    {
        switch (value)
        {
            case CssColor css:
                writer.WriteStringValue(css.Color);
                return;
            case UnknownPaint unknown:
                unknown.Json.WriteTo(writer);
                return;
            default:
                break;
        }

        writer.WriteStartObject();
        switch (value)
        {
            case SolidColor solid:
                writer.WriteString("type", "solid");
                writer.WriteString("color", solid.Color);
                break;
            case LinearGradient linear:
                writer.WriteString("type", "linear");
                WriteStops(writer, linear.Stops);
                WriteNumber(writer, "angle", linear.Angle);
                break;
            case RadialGradient radial:
                writer.WriteString("type", "radial");
                WriteStops(writer, radial.Stops);
                break;
            case AngularGradient angular:
                writer.WriteString("type", "angular");
                WriteStops(writer, angular.Stops);
                WriteNumber(writer, "angle", angular.Angle);
                break;
            case ImagePaint image:
                writer.WriteString("type", "image");
                writer.WriteString("src", image.Src);
                WriteString(writer, "fit", image.Fit?.Value);
                WriteNumber(writer, "scale", image.Scale);
                WriteString(writer, "position", image.Position?.Value);
                WriteNumber(writer, "opacity", image.Opacity);
                WriteString(writer, "underlay", image.Underlay);
                break;
            case PalettePaint palette:
                writer.WriteString("type", "palette");
                writer.WriteStartArray("colors");
                foreach (var color in palette.Colors)
                {
                    writer.WriteStringValue(color);
                }

                writer.WriteEndArray();
                WriteString(writer, "mode", palette.Mode?.Value);
                if (palette.Seed is { } seed)
                {
                    writer.WriteNumber("seed", seed);
                }

                break;
            default:
                throw new JsonException($"{value.GetType().Name} isn't a paint the API knows.");
        }

        writer.WriteEndObject();
    }

    private static string RequiredString(JsonElement paint, string name) =>
        OptionalString(paint, name) ?? throw new JsonException($"The paint has no \"{name}\".");

    private static string? OptionalString(JsonElement paint, string name) =>
        !paint.TryGetProperty(name, out var value) ? null
        : value.ValueKind == JsonValueKind.String ? value.GetString()
        : throw new JsonException($"The paint's \"{name}\" isn't a string.");

    private static double? OptionalNumber(JsonElement paint, string name) =>
        !paint.TryGetProperty(name, out var value) ? null
        : value.ValueKind == JsonValueKind.Number ? value.GetDouble()
        : throw new JsonException($"The paint's \"{name}\" isn't a number.");

    private static List<GradientStop> Stops(JsonElement paint)
    {
        if (!paint.TryGetProperty("stops", out var stops) || stops.ValueKind != JsonValueKind.Array)
        {
            throw new JsonException("The gradient has no \"stops\" array.");
        }

        var list = new List<GradientStop>(stops.GetArrayLength());
        foreach (var stop in stops.EnumerateArray())
        {
            if (stop.ValueKind != JsonValueKind.Object)
            {
                throw new JsonException("A gradient stop isn't an object.");
            }

            list.Add(new GradientStop(
                RequiredString(stop, "color"),
                OptionalNumber(stop, "offset") ?? throw new JsonException("A gradient stop has no \"offset\".")));
        }

        return list;
    }

    private static List<string> Colors(JsonElement paint)
    {
        if (!paint.TryGetProperty("colors", out var colors) || colors.ValueKind != JsonValueKind.Array)
        {
            throw new JsonException("The palette has no \"colors\" array.");
        }

        var list = new List<string>(colors.GetArrayLength());
        foreach (var color in colors.EnumerateArray())
        {
            list.Add(color.ValueKind == JsonValueKind.String
                ? color.GetString()!
                : throw new JsonException("A palette colour isn't a string."));
        }

        return list;
    }

    private static void WriteStops(Utf8JsonWriter writer, IReadOnlyList<GradientStop> stops)
    {
        writer.WriteStartArray("stops");
        foreach (var stop in stops)
        {
            writer.WriteStartObject();
            writer.WriteString("color", stop.Color);
            WriteNumber(writer, "offset", stop.Offset);
            writer.WriteEndObject();
        }

        writer.WriteEndArray();
    }

    private static void WriteString(Utf8JsonWriter writer, string name, string? value)
    {
        if (value is not null)
        {
            writer.WriteString(name, value);
        }
    }

    private static void WriteNumber(Utf8JsonWriter writer, string name, double? value)
    {
        if (value is { } number)
        {
            writer.WriteNumber(name, number);
        }
    }
}
