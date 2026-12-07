using System.Globalization;
using System.Text.Json.Nodes;

namespace Qrdx.Tests.Support;

/// <summary>Compares JSON as the API means it: key order aside, a missing key the same as null, dates as instants, numbers by value.</summary>
internal static class JsonAssert
{
    public static void Equivalent(JsonNode? expected, JsonNode? actual, string path = "$")
    {
        var difference = Difference(expected, actual, path);
        if (difference is not null)
        {
            Assert.Fail(difference);
        }
    }

    public static string? Difference(JsonNode? expected, JsonNode? actual, string path)
    {
        if (expected is null || actual is null)
        {
            return expected is null && actual is null ? null : $"{path}: expected {expected?.ToJsonString() ?? "null"}, got {actual?.ToJsonString() ?? "null"}";
        }

        switch (expected)
        {
            case JsonObject expectedObject when actual is JsonObject actualObject:
                foreach (var key in expectedObject.Select(pair => pair.Key).Union(actualObject.Select(pair => pair.Key)))
                {
                    expectedObject.TryGetPropertyValue(key, out var left);
                    actualObject.TryGetPropertyValue(key, out var right);
                    if (Difference(left, right, $"{path}.{key}") is { } difference)
                    {
                        return difference;
                    }
                }

                return null;
            case JsonArray expectedArray when actual is JsonArray actualArray:
                if (expectedArray.Count != actualArray.Count)
                {
                    return $"{path}: expected {expectedArray.Count} items, got {actualArray.Count}";
                }

                for (var i = 0; i < expectedArray.Count; i++)
                {
                    if (Difference(expectedArray[i], actualArray[i], $"{path}[{i}]") is { } difference)
                    {
                        return difference;
                    }
                }

                return null;
            case JsonValue expectedValue when actual is JsonValue actualValue:
                return SameValue(expectedValue, actualValue) ? null : $"{path}: expected {expected.ToJsonString()}, got {actual.ToJsonString()}";
            default:
                return $"{path}: expected {expected.ToJsonString()}, got {actual.ToJsonString()}";
        }
    }

    private static bool SameValue(JsonValue expected, JsonValue actual)
    {
        if (expected.TryGetValue<string>(out var left) && actual.TryGetValue<string>(out var right))
        {
            return left == right || (IsDate(left, out var a) && IsDate(right, out var b) && a == b);
        }

        if (expected.TryGetValue<bool>(out var leftFlag) && actual.TryGetValue<bool>(out var rightFlag))
        {
            return leftFlag == rightFlag;
        }

        // As doubles, as the API (JavaScript) reads them: System.Text.Json on .NET Framework writes 0.35
        // as 0.34999999999999998, the same double
        return double.TryParse(expected.ToJsonString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var leftNumber)
            && double.TryParse(actual.ToJsonString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var rightNumber)
            && leftNumber.Equals(rightNumber);
    }

    private static bool IsDate(string text, out DateTimeOffset value)
    {
        value = default;
        return text.Length >= 20 && text[10] == 'T' && DateTimeOffset.TryParse(text, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out value);
    }
}
