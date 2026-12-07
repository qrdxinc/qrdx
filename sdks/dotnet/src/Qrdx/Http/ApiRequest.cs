using System.Globalization;
using System.Text;

namespace Qrdx.Http;

/// <summary>Whether a call sends the API key.</summary>
internal enum KeyUse
{
    /// <summary>Sent; without one the call fails before any request.</summary>
    Required,

    /// <summary>Sent when the client has one.</summary>
    Optional,

    /// <summary>Never sent.</summary>
    None,
}

/// <summary>One API call: what to send, and whether repeating it is safe.</summary>
internal sealed class ApiRequest(HttpMethod method, string path)
{
    public HttpMethod Method { get; } = method;

    public string Path { get; } = path;

    public QueryString Query { get; } = new();

    /// <summary>The JSON body, already serialised, so every attempt sends the same bytes.</summary>
    public byte[]? Body { get; init; }

    public Dictionary<string, string> Headers { get; } = new(StringComparer.OrdinalIgnoreCase);

    public KeyUse Key { get; init; } = KeyUse.Required;

    /// <summary>Whether a 5xx answer or a dropped connection may be retried (a 429 always may).</summary>
    public bool RetrySafe { get; init; }

    /// <summary>A longer wait than the client's timeout, for AI art.</summary>
    public TimeSpan? MinimumTimeout { get; init; }

    public static ApiRequest Get(string path) => new(HttpMethod.Get, path) { RetrySafe = true };

    public static ApiRequest Delete(string path) => new(HttpMethod.Delete, path) { RetrySafe = true };

    public static ApiRequest Patch(string path, byte[] body) => new(new HttpMethod("PATCH"), path) { Body = body, RetrySafe = true };

    public static ApiRequest Post(string path, byte[] body, bool retrySafe) => new(HttpMethod.Post, path) { Body = body, RetrySafe = retrySafe };
}

/// <summary>Query parameters in the order they're added; null values are left out.</summary>
internal sealed class QueryString
{
    private readonly List<KeyValuePair<string, string>> _parameters = [];

    public IReadOnlyList<KeyValuePair<string, string>> Parameters => _parameters;

    public QueryString Add(string name, string? value)
    {
        if (value is not null)
        {
            _parameters.Add(new(name, value));
        }

        return this;
    }

    public QueryString Add(string name, int? value) =>
        Add(name, value?.ToString(CultureInfo.InvariantCulture));

    public QueryString Add(string name, double? value) =>
        Add(name, value?.ToString("R", CultureInfo.InvariantCulture));

    public QueryString Add(string name, bool? value) =>
        Add(name, value is null ? null : value.Value ? "true" : "false");

    public override string ToString()
    {
        if (_parameters.Count == 0)
        {
            return "";
        }

        var text = new StringBuilder("?");
        foreach (var parameter in _parameters)
        {
            if (text.Length > 1)
            {
                text.Append('&');
            }

            text.Append(Uri.EscapeDataString(parameter.Key)).Append('=').Append(Uri.EscapeDataString(parameter.Value));
        }

        return text.ToString();
    }
}
