using System.Diagnostics;
using System.Text;
using System.Text.Json;

namespace Qrdx.Tests;

/// <summary>
/// QrdxWebhook against the server's own verifySignature: Fixtures/webhook-cases.json holds headers the
/// server answered and signatures Node's crypto computed (Fixtures/webhook-cases.ts writes it).
/// </summary>
public sealed class WebhookTests
{
    private static readonly JsonElement Fixture = JsonElement.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "Fixtures", "webhook-cases.json")));

    private static readonly string Secret = Fixture.GetProperty("secret").GetString()!;

    private static readonly string Body = Fixture.GetProperty("body").GetString()!;

    private static readonly long Timestamp = Fixture.GetProperty("timestamp").GetInt64();

    private static DateTimeOffset At(double seconds) => DateTimeOffset.FromUnixTimeMilliseconds((long)Math.Round(seconds * 1000));

    public static TheoryData<string> Cases()
    {
        var data = new TheoryData<string>();
        foreach (var item in Fixture.GetProperty("cases").EnumerateArray())
        {
            data.Add(item.GetProperty("name").GetString()!);
        }

        return data;
    }

    [Fact]
    public void The_fixture_has_the_servers_cases()
    {
        Assert.True(Fixture.GetProperty("cases").GetArrayLength() >= 50);
        Assert.Contains(Fixture.GetProperty("cases").EnumerateArray(), item => item.GetProperty("valid").GetBoolean());
        Assert.Contains(Fixture.GetProperty("cases").EnumerateArray(), item => !item.GetProperty("valid").GetBoolean());
    }

    [Theory]
    [MemberData(nameof(Cases))]
    public void Each_header_gets_the_servers_answer(string name)
    {
        var item = Fixture.GetProperty("cases").EnumerateArray().Single(c => c.GetProperty("name").GetString() == name);
        var header = item.GetProperty("header").GetString()!;
        if (item.TryGetProperty("repeat", out var repeat))
        {
            var text = repeat.GetProperty("text").GetString()!;
            header = new StringBuilder(text.Length * repeat.GetProperty("times").GetInt32()).Insert(0, text, repeat.GetProperty("times").GetInt32()).Append(header).ToString();
        }

        var body = item.TryGetProperty("body", out var b) ? b.GetString()! : Body;
        var secret = item.TryGetProperty("secret", out var s) ? s.GetString()! : Secret;
        var now = At(item.TryGetProperty("now", out var n) ? n.GetDouble() : Timestamp + 10);
        var tolerance = TimeSpan.FromSeconds(item.TryGetProperty("tolerance", out var t) ? t.GetDouble() : 300);
        var expected = item.GetProperty("valid").GetBoolean();

        var watch = Stopwatch.StartNew();
        Assert.Equal(expected, QrdxWebhook.TryVerify(body, header, secret, tolerance, now));
        Assert.Equal(expected, QrdxWebhook.TryVerify(Encoding.UTF8.GetBytes(body), header, secret, tolerance, now));
        if (expected)
        {
            QrdxWebhook.Verify(body, header, secret, tolerance, now);
        }
        else
        {
            Assert.Throws<InvalidSignatureException>(() => QrdxWebhook.Verify(body, header, secret, tolerance, now));
        }

        Assert.True(watch.Elapsed < TimeSpan.FromSeconds(2), $"took {watch.Elapsed}");
    }

    [Fact]
    public void Sign_matches_nodes_crypto()
    {
        foreach (var vector in Fixture.GetProperty("vectors").EnumerateArray())
        {
            var body = vector.GetProperty("body").GetString()!;
            var header = vector.GetProperty("header").GetString()!;

            Assert.Equal(header, QrdxWebhook.Sign(body, Secret, DateTimeOffset.FromUnixTimeSeconds(Timestamp)));
            Assert.Equal(header, QrdxWebhook.Sign(Encoding.UTF8.GetBytes(body), Secret, DateTimeOffset.FromUnixTimeSeconds(Timestamp)));
            Assert.EndsWith(",v1=" + vector.GetProperty("v1").GetString(), header, StringComparison.Ordinal);
            QrdxWebhook.Verify(body, header, Secret, now: At(Timestamp + 1));
        }
    }

    [Fact]
    public void Each_refusal_says_why()
    {
        var header = QrdxWebhook.Sign(Body, Secret, DateTimeOffset.FromUnixTimeSeconds(Timestamp));
        var now = At(Timestamp);

        Assert.Equal("No X-QRdx-Signature header.", Refusal(Body, null, Secret, now));
        Assert.Equal("No X-QRdx-Signature header.", Refusal(Body, "", Secret, now));
        Assert.Equal("No signing secret was given.", Refusal(Body, header, "", now));
        Assert.Equal("The X-QRdx-Signature header has no timestamp.", Refusal(Body, "v1=abc", Secret, now));
        Assert.Equal("The X-QRdx-Signature header has no v1 signature.", Refusal(Body, $"t={Timestamp}", Secret, now));
        Assert.Equal("The timestamp is outside the tolerance (check the server's clock).", Refusal(Body, header, Secret, At(Timestamp + 301)));
        Assert.Equal("The signature doesn't match (hash the raw body, with the current secret).", Refusal(Body + " ", header, Secret, now));
        Assert.Throws<ArgumentNullException>(() => QrdxWebhook.TryVerify(Body, header, null!));
    }

    [Fact]
    public void Construct_event_verifies_then_reads_the_body()
    {
        var header = QrdxWebhook.Sign(Body, Secret, DateTimeOffset.FromUnixTimeSeconds(Timestamp));

        var webhookEvent = QrdxWebhook.ConstructEvent(Body, header, Secret, now: At(Timestamp));

        Assert.Equal("evt_1", webhookEvent.Id);
        Assert.Equal(HookEvent.ScanCreated, webhookEvent.Type);
        Assert.Equal("cmc1", webhookEvent.Data.GetProperty("codeId").GetString());
        Assert.Throws<InvalidSignatureException>(() => QrdxWebhook.ConstructEvent(Body, header, Secret + "x", now: At(Timestamp)));
        Assert.Throws<QrdxDecodeException>(() => QrdxWebhook.ConstructEvent("not json", QrdxWebhook.Sign("not json", Secret, DateTimeOffset.FromUnixTimeSeconds(Timestamp)), Secret, now: At(Timestamp)));
    }

    [Fact]
    public void Bytes_that_arent_utf8_are_hashed_as_they_are()
    {
        byte[] body = [0xff, 0xfe, 0x00, 0x41];
        var header = QrdxWebhook.Sign(body, Secret, DateTimeOffset.FromUnixTimeSeconds(Timestamp));

        Assert.True(QrdxWebhook.TryVerify(body, header, Secret, now: At(Timestamp)));
        Assert.False(QrdxWebhook.TryVerify(Encoding.UTF8.GetString(body), header, Secret, now: At(Timestamp)));
    }

    [Fact]
    public void The_default_clock_and_tolerance_take_a_fresh_signature()
    {
        var header = QrdxWebhook.Sign(Body, Secret);

        Assert.True(QrdxWebhook.TryVerify(Body, header, Secret));
        Assert.Equal(TimeSpan.FromMinutes(5), QrdxWebhook.DefaultTolerance);
        Assert.Equal("X-QRdx-Signature", QrdxWebhook.SignatureHeader);
    }

    private static string? Refusal(string body, string? header, string secret, DateTimeOffset now)
    {
        try
        {
            QrdxWebhook.Verify(body, header, secret, now: now);
            return null;
        }
        catch (InvalidSignatureException error)
        {
            return error.Message;
        }
    }
}
