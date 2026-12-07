using System.Net;
using Qrdx.Tests.Support;

namespace Qrdx.Tests;

/// <summary>Retries: always on 429, on 5xx and dropped connections only where repeating is safe; waits through an injected clock.</summary>
public sealed class RetryTests
{
    private const string RateLimited = """{"code":"RATE_LIMITED","message":"Slow down","status":429}""";
    private const string Unavailable = """{"code":"UNAVAILABLE","message":"Try again","status":503}""";

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static Dictionary<string, string> RetryAfter(string value) => new() { ["Retry-After"] = value };

    [Fact]
    public async Task A_429_waits_its_retry_after_then_succeeds()
    {
        var time = new InstantTime();
        var mock = new MockApi().Enqueue((HttpStatusCode)429, RateLimited, RetryAfter("2"));
        using var client = MockApi.Client(mock, time: time);

        await client.Codes.ListAsync(cancellationToken: Ct);

        Assert.Equal(2, mock.Requests.Count);
        Assert.Equal([TimeSpan.FromSeconds(2)], time.Waits);
    }

    [Fact]
    public async Task A_429_without_retry_after_backs_off()
    {
        var time = new InstantTime();
        var mock = new MockApi().Enqueue((HttpStatusCode)429, RateLimited).Enqueue((HttpStatusCode)429, RateLimited);
        using var client = MockApi.Client(mock, time: time);

        await client.Themes.ListAsync(Ct);

        Assert.Equal(3, mock.Requests.Count);
        Assert.InRange(time.Waits[0].TotalSeconds, 1, 1.25);
        Assert.InRange(time.Waits[1].TotalSeconds, 2, 2.5);
    }

    [Fact]
    public async Task A_429_asking_past_the_cap_throws_at_once()
    {
        var time = new InstantTime();
        var mock = new MockApi().Enqueue((HttpStatusCode)429, RateLimited, RetryAfter("7200"));
        using var client = MockApi.Client(mock, time: time);

        var error = await Assert.ThrowsAsync<RateLimitedException>(() => client.Codes.ListAsync(cancellationToken: Ct));

        Assert.Equal(TimeSpan.FromHours(2), error.RetryAfter);
        Assert.Single(mock.Requests);
        Assert.Empty(time.Waits);
    }

    [Fact]
    public async Task A_retry_after_date_is_read_against_the_clock()
    {
        var time = new InstantTime();
        var when = time.Now.AddSeconds(30).ToString("r", System.Globalization.CultureInfo.InvariantCulture);
        var mock = new MockApi().Enqueue((HttpStatusCode)429, RateLimited, RetryAfter(when));
        using var client = MockApi.Client(mock, time: time);

        await client.MeAsync(Ct);

        Assert.Equal([TimeSpan.FromSeconds(30)], time.Waits);
    }

    [Fact]
    public async Task A_5xx_is_retried_on_safe_calls_and_gives_up_after_max_retries()
    {
        var time = new InstantTime();
        var mock = new MockApi();
        for (var i = 0; i < 3; i++)
        {
            mock.Enqueue(HttpStatusCode.ServiceUnavailable, Unavailable);
        }

        using var client = MockApi.Client(mock, time: time);

        await Assert.ThrowsAsync<ServerException>(() => client.Codes.GetAsync("cmc1code", Ct));

        Assert.Equal(3, mock.Requests.Count);
        Assert.Equal(2, time.Waits.Count);
    }

    [Fact]
    public async Task A_5xx_retry_after_is_capped_at_max_retry_wait()
    {
        var time = new InstantTime();
        var mock = new MockApi().Enqueue(HttpStatusCode.ServiceUnavailable, Unavailable, RetryAfter("600"));
        using var client = MockApi.Client(mock, time: time);

        await client.Codes.GetAsync("cmc1code", Ct);

        Assert.Equal([TimeSpan.FromSeconds(60)], time.Waits);
    }

    [Fact]
    public async Task Creating_codes_is_retried_with_the_same_idempotency_key_and_body()
    {
        var mock = new MockApi().Enqueue(HttpStatusCode.ServiceUnavailable, Unavailable);
        using var client = MockApi.Client(mock);

        await Calls.ByOperation["createCodes"](client, Ct);

        var requests = mock.Requests;
        Assert.Equal(2, requests.Count);
        Assert.Equal(requests[0].Header("Idempotency-Key"), requests[1].Header("Idempotency-Key"));
        Assert.Equal(requests[0].Body, requests[1].Body);
    }

    [Theory]
    [InlineData("createBarcode")]
    [InlineData("createHook")]
    public async Task Creates_that_could_repeat_are_not_retried_on_5xx(string operationId)
    {
        var mock = new MockApi().Enqueue(HttpStatusCode.ServiceUnavailable, Unavailable);
        using var client = MockApi.Client(mock);

        await Assert.ThrowsAsync<ServerException>(() => Calls.ByOperation[operationId](client, Ct));

        Assert.Single(mock.Requests);
    }

    [Theory]
    [InlineData("addCodeAlias")]
    [InlineData("createBarcodeImage")]
    [InlineData("createArt")]
    [InlineData("createConversion")]
    public async Task Posts_that_are_safe_to_repeat_are_retried_on_5xx(string operationId)
    {
        var mock = new MockApi().Enqueue(HttpStatusCode.BadGateway, Unavailable);
        using var client = MockApi.Client(mock);

        await Calls.ByOperation[operationId](client, Ct);

        Assert.Equal(2, mock.Requests.Count);
    }

    [Fact]
    public async Task A_conversion_without_your_id_is_not_retried()
    {
        var mock = new MockApi().Enqueue(HttpStatusCode.BadGateway, Unavailable);
        using var client = MockApi.Client(mock);

        await Assert.ThrowsAsync<ServerException>(() => client.Conversions.CreateAsync(new ConversionInput { Sid = "qs_1", Name = "signup" }, Ct));

        Assert.Single(mock.Requests);
    }

    [Fact]
    public async Task A_429_is_retried_even_where_a_5xx_isnt()
    {
        var mock = new MockApi().Enqueue((HttpStatusCode)429, RateLimited, RetryAfter("1"));
        using var client = MockApi.Client(mock);

        await Calls.ByOperation["createBarcode"](client, Ct);

        Assert.Equal(2, mock.Requests.Count);
    }

    [Fact]
    public async Task A_dropped_connection_is_retried_when_safe_then_reported()
    {
        var mock = new MockApi { BeforeAnswer = (_, _) => throw new HttpRequestException("connection reset") };
        using var client = MockApi.Client(mock);

        var error = await Assert.ThrowsAsync<QrdxConnectionException>(() => client.Codes.ListAsync(cancellationToken: Ct));
        Assert.IsType<HttpRequestException>(error.InnerException);
        Assert.Equal(3, mock.Requests.Count);

        var unsafeMock = new MockApi { BeforeAnswer = (_, _) => throw new HttpRequestException("connection reset") };
        using var unsafeClient = MockApi.Client(unsafeMock);
        await Assert.ThrowsAsync<QrdxConnectionException>(() => Calls.ByOperation["createBarcode"](unsafeClient, Ct));
        Assert.Single(unsafeMock.Requests);
    }

    [Fact]
    public async Task Max_retries_zero_turns_retries_off()
    {
        var mock = new MockApi().Enqueue((HttpStatusCode)429, RateLimited, RetryAfter("1"));
        using var client = MockApi.Client(mock, maxRetries: 0);

        await Assert.ThrowsAsync<RateLimitedException>(() => client.Codes.ListAsync(cancellationToken: Ct));

        Assert.Single(mock.Requests);
    }
}
