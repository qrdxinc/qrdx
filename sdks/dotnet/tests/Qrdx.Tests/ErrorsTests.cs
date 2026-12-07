using System.Net;
using System.Text.Json;
using Qrdx.Tests.Support;

namespace Qrdx.Tests;

/// <summary>Every documented error answer becomes the right exception, with the API's code, message, body and headers.</summary>
public sealed class ErrorsTests
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static readonly Dictionary<int, Type> Kinds = new()
    {
        [400] = typeof(BadRequestException),
        [401] = typeof(UnauthorizedException),
        [402] = typeof(PaymentRequiredException),
        [403] = typeof(ForbiddenException),
        [404] = typeof(NotFoundException),
        [409] = typeof(ConflictException),
        [413] = typeof(PayloadTooLargeException),
        [415] = typeof(UnsupportedMediaTypeException),
        [422] = typeof(UnprocessableEntityException),
        [429] = typeof(RateLimitedException),
        [500] = typeof(ServerException),
        [502] = typeof(ServerException),
        [503] = typeof(ServerException),
        [504] = typeof(ServerException),
    };

    public static TheoryData<string, int, string> DocumentedErrors()
    {
        var data = new TheoryData<string, int, string>();
        foreach (var (operation, status, name, _) in Errors())
        {
            data.Add(operation, status, name);
        }

        return data;
    }

    [Fact]
    public void The_document_has_error_examples_for_every_operation()
    {
        var withErrors = Errors().Select(error => error.Operation).Distinct().Count();
        Assert.Equal(30, withErrors);
        Assert.True(Errors().Count() > 100, $"only {Errors().Count()} error examples");
    }

    [Theory]
    [MemberData(nameof(DocumentedErrors))]
    public async Task Each_documented_error_becomes_its_exception(string operationId, int status, string example)
    {
        var body = Errors().Single(error => error.Operation == operationId && error.Status == status && error.Name == example).Body;
        var mock = new MockApi().Enqueue((HttpStatusCode)status, body, new Dictionary<string, string> { ["X-Request-Id"] = "req_1" });
        using var client = MockApi.Client(mock, maxRetries: 0);

        var error = await Assert.ThrowsAnyAsync<QrdxApiException>(() => Calls.ByOperation[operationId](client, Ct));

        Assert.IsType(Kinds[status], error);
        Assert.Equal(status, (int)error.StatusCode);
        using var json = JsonDocument.Parse(body);
        Assert.Equal(json.RootElement.GetProperty("code").GetString(), error.Code);
        Assert.Equal(json.RootElement.GetProperty("message").GetString(), error.Message);
        Assert.Equal(body, error.Body);
        Assert.Equal("req_1", error.Headers["x-request-id"]);
        if (json.RootElement.TryGetProperty("data", out var data))
        {
            Assert.Equal(data.GetRawText(), error.Details!.Value.GetRawText());
        }

        Assert.Single(mock.Requests);
    }

    [Fact]
    public async Task An_oauth_shaped_error_without_code_uses_error_and_its_description()
    {
        var mock = new MockApi().Enqueue(HttpStatusCode.Unauthorized, """{"error":"invalid_token","error_description":"The token expired"}""");
        using var client = MockApi.Client(mock);

        var error = await Assert.ThrowsAsync<UnauthorizedException>(() => client.MeAsync(Ct));

        Assert.Equal("invalid_token", error.Code);
        Assert.Equal("The token expired", error.Message);
    }

    [Fact]
    public async Task A_body_that_isnt_json_still_gives_the_status()
    {
        var mock = new MockApi().Enqueue(_ => new HttpResponseMessage(HttpStatusCode.BadGateway) { Content = new StringContent("<html>Bad gateway</html>"), ReasonPhrase = "Bad Gateway" });
        using var client = MockApi.Client(mock, maxRetries: 0);

        var error = await Assert.ThrowsAsync<ServerException>(() => client.Codes.GetAsync("cmc1code", Ct));

        Assert.Equal("UNKNOWN", error.Code);
        Assert.Equal("Bad Gateway", error.Message);
        Assert.Null(error.Details);
        Assert.Equal("<html>Bad gateway</html>", error.Body);
        Assert.Contains("502 UNKNOWN", error.ToString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task An_undocumented_status_is_a_plain_api_exception()
    {
        var mock = new MockApi().Enqueue((HttpStatusCode)418, """{"code":"TEAPOT","message":"No coffee"}""");
        using var client = MockApi.Client(mock);

        var error = await Assert.ThrowsAsync<QrdxApiException>(() => client.Themes.ListAsync(Ct));

        Assert.Equal("TEAPOT", error.Code);
    }

    [Fact]
    public async Task A_success_this_version_cant_read_fails_loudly_with_the_body()
    {
        var mock = new MockApi()
            .Enqueue(HttpStatusCode.OK, """{"data":{"id":"u1","name":"Ada","image":null}}""")
            .Enqueue(HttpStatusCode.OK, "not json");
        using var client = MockApi.Client(mock);

        var missing = await Assert.ThrowsAsync<QrdxDecodeException>(() => client.MeAsync(Ct));
        var garbled = await Assert.ThrowsAsync<QrdxDecodeException>(() => client.MeAsync(Ct));

        Assert.Contains("email", missing.Message, StringComparison.Ordinal);
        Assert.Equal("not json", garbled.Body);
        Assert.IsAssignableFrom<JsonException>(missing.InnerException);
    }

    private static IEnumerable<(string Operation, int Status, string Name, string Body)> Errors()
    {
        var document = OpenApi.Document;
        foreach (var operation in document.Operations)
        {
            foreach (var response in operation.Node.GetProperty("responses").EnumerateObject().Where(response => response.Name[0] is '4' or '5'))
            {
                var resolved = document.Resolve(response.Value);
                if (!resolved.TryGetProperty("content", out var content) || !content.TryGetProperty("application/json", out var json))
                {
                    continue;
                }

                var status = int.Parse(response.Name, System.Globalization.CultureInfo.InvariantCulture);
                if (json.TryGetProperty("examples", out var examples))
                {
                    foreach (var example in examples.EnumerateObject())
                    {
                        yield return (operation.Id, status, example.Name, example.Value.GetProperty("value").GetRawText());
                    }
                }
                else if (json.TryGetProperty("example", out var single))
                {
                    yield return (operation.Id, status, "example", single.GetRawText());
                }
            }
        }
    }
}
