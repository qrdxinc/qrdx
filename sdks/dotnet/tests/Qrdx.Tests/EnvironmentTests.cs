using Qrdx.Tests.Support;

namespace Qrdx.Tests;

/// <summary>Runs alone: these tests change the process's environment variables.</summary>
[CollectionDefinition(nameof(ChangesEnvironment), DisableParallelization = true)]
public sealed class ChangesEnvironment;

/// <summary>QRDX_API_KEY and QRDX_BASE_URL, read when the options leave the key and the address out.</summary>
[Collection(nameof(ChangesEnvironment))]
public sealed class EnvironmentTests
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task The_key_and_the_base_url_fall_back_to_the_environment()
    {
        var savedKey = Environment.GetEnvironmentVariable("QRDX_API_KEY");
        var savedUrl = Environment.GetEnvironmentVariable("QRDX_BASE_URL");
        try
        {
            Environment.SetEnvironmentVariable("QRDX_API_KEY", "qrdx_from_env");
            Environment.SetEnvironmentVariable("QRDX_BASE_URL", MockApi.BaseUrl + "/");
            var mock = new MockApi();

            using var fromEnvironment = new QrdxClient(new QrdxClientOptions { HttpClient = new HttpClient(mock) });
            await fromEnvironment.MeAsync(Ct);
            Assert.Equal(new Uri(MockApi.BaseUrl), fromEnvironment.BaseUrl);
            Assert.Equal("Bearer qrdx_from_env", mock.Requests[0].Header("Authorization"));

            // A key you pass wins; an empty one counts as none, without falling back
            using var given = new QrdxClient(new QrdxClientOptions { ApiKey = "qrdx_given", HttpClient = new HttpClient(mock) });
            await given.MeAsync(Ct);
            Assert.Equal("Bearer qrdx_given", mock.Requests[1].Header("Authorization"));
            using var empty = new QrdxClient(new QrdxClientOptions { ApiKey = "", HttpClient = new HttpClient(mock) });
            await Assert.ThrowsAsync<MissingApiKeyException>(() => empty.MeAsync(Ct));
            Assert.Equal(2, mock.Requests.Count);

            // Without QRDX_BASE_URL, the API's own address
            Environment.SetEnvironmentVariable("QRDX_BASE_URL", null);
            using var plain = new QrdxClient();
            Assert.Equal("https://api.qrdx.dev/v1", plain.BaseUrl.AbsoluteUri);
        }
        finally
        {
            Environment.SetEnvironmentVariable("QRDX_API_KEY", savedKey);
            Environment.SetEnvironmentVariable("QRDX_BASE_URL", savedUrl);
        }
    }
}
