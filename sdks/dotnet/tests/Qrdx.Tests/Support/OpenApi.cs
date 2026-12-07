using System.Collections.Concurrent;
using System.Text.Json;
using System.Text.RegularExpressions;
using Json.Schema;

namespace Qrdx.Tests.Support;

/// <summary>One operation of apps/app/public/openapi.json.</summary>
internal sealed record Operation(string Id, string Method, string Path, Regex Matcher, string Pointer, JsonElement Node, IReadOnlyList<JsonElement> Parameters)
{
    public JsonElement? RequestBody => Node.TryGetProperty("requestBody", out var body) ? body : null;

    /// <summary>The operation's security: none (<c>[]</c>), optional (it lists <c>{}</c>) or required.</summary>
    public string Security
    {
        get
        {
            var security = Node.GetProperty("security");
            if (security.GetArrayLength() == 0)
            {
                return "none";
            }

            return security.EnumerateArray().Any(item => item.ValueKind == JsonValueKind.Object && !item.EnumerateObject().Any())
                ? "optional"
                : "required";
        }
    }
}

/// <summary>The OpenAPI document the mock API and the model tests are built from.</summary>
internal sealed class OpenApi
{
    private static readonly Lazy<OpenApi> Instance = new(() => new OpenApi(Path.Combine(AppContext.BaseDirectory, "Fixtures", "openapi.json")));

    private readonly ConcurrentDictionary<string, JsonSchema> _schemas = new();
    private readonly string _defs;
    private int _schemaCount;

    private OpenApi(string path)
    {
        Text = File.ReadAllText(path);
        Root = JsonElement.Parse(Text);
        _defs = Rewrite(Root.GetProperty("components").GetProperty("schemas").GetRawText());
        var operations = new List<Operation>();
        foreach (var pathItem in Root.GetProperty("paths").EnumerateObject())
        {
            var pathParameters = pathItem.Value.TryGetProperty("parameters", out var shared) ? shared.EnumerateArray().ToList() : [];
            var pattern = "^" + Regex.Replace(Regex.Escape(pathItem.Name), @"\\\{(\w+)}", "(?<$1>[^/]+)") + "$";
            foreach (var method in pathItem.Value.EnumerateObject())
            {
                if (method.Name is not ("get" or "post" or "put" or "patch" or "delete"))
                {
                    continue;
                }

                var parameters = pathParameters.Concat(method.Value.TryGetProperty("parameters", out var own) ? own.EnumerateArray() : []).ToList();
                operations.Add(new Operation(
                    method.Value.GetProperty("operationId").GetString()!,
                    method.Name.ToUpperInvariant(),
                    pathItem.Name,
                    new Regex(pattern, RegexOptions.CultureInvariant),
                    $"/paths/{Escape(pathItem.Name)}/{method.Name}",
                    method.Value,
                    parameters));
            }
        }

        Operations = operations;
    }

    public static OpenApi Document => Instance.Value;

    public string Text { get; }

    public JsonElement Root { get; }

    public IReadOnlyList<Operation> Operations { get; }

    public Operation this[string operationId] => Operations.Single(operation => operation.Id == operationId);

    public JsonElement Schema(string name) => Root.GetProperty("components").GetProperty("schemas").GetProperty(name);

    public (Operation Operation, Dictionary<string, string> PathValues)? Match(string method, string path)
    {
        // Literal paths first, so /hooks/sample isn't read as /hooks/{id}
        foreach (var operation in Operations.Where(operation => operation.Method == method).OrderBy(operation => operation.Path.Count(c => c == '{')))
        {
            var match = operation.Matcher.Match(path);
            if (match.Success)
            {
                return (operation, operation.Matcher.GetGroupNames().Where(name => !int.TryParse(name, out _)).ToDictionary(name => name, name => Uri.UnescapeDataString(match.Groups[name].Value)));
            }
        }

        return null;
    }

    /// <summary>Follows a <c>$ref</c> to a component (a shared response, say).</summary>
    public JsonElement Resolve(JsonElement node)
    {
        while (node.ValueKind == JsonValueKind.Object && node.TryGetProperty("$ref", out var reference) && reference.GetString()!.StartsWith("#/", StringComparison.Ordinal))
        {
            node = At(reference.GetString()!.Substring(1));
        }

        return node;
    }

    public JsonElement At(string pointer)
    {
        var node = Root;
        foreach (var token in pointer.Split('/').Skip(1))
        {
            var name = token.Replace("~1", "/").Replace("~0", "~");
            node = node.ValueKind == JsonValueKind.Array ? node[int.Parse(name, System.Globalization.CultureInfo.InvariantCulture)] : node.GetProperty(name);
        }

        return node;
    }

    /// <summary>A JSON Schema (draft 2020-12) for a schema node of the document, with the components as <c>$defs</c>.</summary>
    public JsonSchema Compile(JsonElement schema)
    {
        var text = Rewrite(schema.GetRawText());
        return _schemas.GetOrAdd(text, key =>
        {
            var document = $$"""{"$schema":"https://json-schema.org/draft/2020-12/schema","$defs":{{_defs}},"allOf":[{{key}}]}""";
            var id = Interlocked.Increment(ref _schemaCount);
            return JsonSchema.FromText(document, baseUri: new Uri($"https://mock.qrdx.test/schemas/{id}"));
        });
    }

    /// <summary>Why <paramref name="instance"/> fails <paramref name="schema"/>, or null when it passes.</summary>
    public string? Check(JsonElement schema, JsonElement instance)
    {
        var results = Compile(schema).Evaluate(instance, new EvaluationOptions { OutputFormat = OutputFormat.List });
        if (results.IsValid)
        {
            return null;
        }

        var problems = (results.Details ?? [])
            .Where(detail => detail.Errors is { Count: > 0 })
            .SelectMany(detail => detail.Errors!.Select(error => (Key: error.Key, Text: $"{detail.InstanceLocation} {detail.EvaluationPath}: {error.Key} {error.Value}")))
            .OrderBy(error => error.Key is "allOf" or "anyOf" or "oneOf" ? 1 : 0)
            .Select(error => error.Text)
            .Distinct()
            .Take(12);
        return string.Join("; ", problems);
    }

    private static string Rewrite(string json) => json.Replace("\"#/components/schemas/", "\"#/$defs/");

    private static string Escape(string name) => name.Replace("~", "~0").Replace("/", "~1");
}
