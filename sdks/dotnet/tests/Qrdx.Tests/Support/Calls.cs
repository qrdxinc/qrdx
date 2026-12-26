using System.Text.Json.Nodes;

namespace Qrdx.Tests.Support;

/// <summary>One call through the client for each operation in the document, keyed by operationId.</summary>
internal static class Calls
{
    public static readonly IReadOnlyDictionary<string, Func<QrdxClient, CancellationToken, Task<object?>>> ByOperation =
        new Dictionary<string, Func<QrdxClient, CancellationToken, Task<object?>>>
        {
            ["getQrImage"] = async (c, ct) => await c.RenderAsync("https://qrdx.dev", new RenderOptions { Size = 256 }, ct),
            ["listCommunityItems"] = async (c, ct) => await c.Community.ListAsync(new CommunityListOptions { Type = CommunityItemType.Theme, Query = "bistro", Tag = "minimal", Limit = 20, Offset = 0 }, ct),
            ["getCommunityItem"] = async (c, ct) => await c.Community.GetAsync("theme:bistro-ink", ct),
            ["listCodes"] = async (c, ct) => await c.Codes.ListAsync(new CodeListOptions { Status = CodeListStatus.All, Query = "menu", Limit = 10, Offset = 0 }, ct),
            ["createCodes"] = async (c, ct) => await c.Codes.CreateAsync(
                new CodeInput
                {
                    DestinationUrl = "https://example.com/menu",
                    Title = "Menu",
                    Style = new Style { FgColor = "#1d4ed8", BodyPattern = BodyPattern.Rounded },
                },
                cancellationToken: ct),
            ["getCode"] = async (c, ct) => await c.Codes.GetAsync("cmc1code", ct),
            ["updateCode"] = async (c, ct) => await c.Codes.UpdateAsync("cmc1code", new CodeUpdate { Title = "Spring menu", Archived = false }, ct),
            ["deleteCode"] = async (c, ct) => await c.Codes.DeleteAsync("cmc1code", ct),
            ["getCodeScans"] = async (c, ct) => await c.Codes.ScansAsync("cmc1code", new ScanOptions { Range = ScanRange.Last90Days, Limit = 10, Before = "2026-12-01T00:00:00.000Z" }, ct),
            ["getCodeHealth"] = async (c, ct) => await c.Codes.HealthAsync(new HealthOptions { Type = HealthIssueType.Destination, Severity = HealthSeverity.Critical, Limit = 20 }, ct),
            ["listCodeAliases"] = async (c, ct) => await c.Aliases.ListAsync("cmc1code", ct),
            ["addCodeAlias"] = async (c, ct) => await c.Aliases.AddAsync("cmc1code", "/r/abc", ct),
            ["deleteCodeAlias"] = async (c, ct) => await c.Aliases.DeleteAsync("cmc1code", "alias1", ct),
            ["createConversion"] = async (c, ct) => await c.Conversions.CreateAsync(
                new ConversionInput
                {
                    Sid = "qs_abc123",
                    Name = "purchase",
                    Value = 19.99m,
                    Currency = "EUR",
                    Id = "order-1042",
                    Metadata = new JsonObject { ["plan"] = "pro", ["seats"] = 3, ["trial"] = false },
                },
                ct),
            ["listHooks"] = async (c, ct) => await c.Hooks.ListAsync(ct),
            ["createHook"] = async (c, ct) => await c.Hooks.CreateAsync("https://example.com/hooks/qrdx", [HookEvent.ScanCreated, HookEvent.CodeUpdated], ct),
            ["getHook"] = async (c, ct) => await c.Hooks.GetAsync("hook1", ct),
            ["deleteHook"] = async (c, ct) =>
            {
                await c.Hooks.DeleteAsync("hook1", ct);
                return null;
            },
            ["getHookSamples"] = async (c, ct) => await c.Hooks.SamplesAsync(HookEvent.ScanCreated, ct),
            ["getTriggerSamples"] = async (c, ct) => await c.Hooks.TriggerSamplesAsync("new_scan", ct),
            ["subscribeTrigger"] = async (c, ct) => await c.Hooks.SubscribeTriggerAsync("new_scan", "https://example.com/hooks/qrdx", ct),
            ["unsubscribeTrigger"] = async (c, ct) =>
            {
                await c.Hooks.UnsubscribeTriggerAsync("new_scan", "hook1", ct);
                return null;
            },
            ["runAction"] = async (c, ct) => await c.Actions.RunAsync("create_dynamic_code", new ActionInput { DestinationUrl = "https://example.com/menu", Title = "Spring menu" }, ct),
            ["getProfile"] = async (c, ct) => await c.MeAsync(ct),
            ["listThemes"] = async (c, ct) => await c.Themes.ListAsync(ct),
            ["getTheme"] = async (c, ct) => await c.Themes.GetAsync("theme1", ct),
            ["getBrandKit"] = async (c, ct) => await c.Themes.BrandKitAsync(ct),
            ["getBarcodeImage"] = async (c, ct) => await c.Barcodes.RenderAsync(
                new BarcodeRenderRequest { Format = BarcodeFormat.Ean13, Data = "5901234123457", Type = BarcodeImageType.Png, Scale = 3, Height = 20.5, QuietZone = 10, Text = true, Rotate = 90, Fg = "#000000", Bg = "#ffffff" },
                ct),
            ["createBarcodeImage"] = async (c, ct) => await c.Barcodes.RenderPostAsync(
                new BarcodeRenderRequest { Format = BarcodeFormat.Gs1128, Data = "(01)09506000134352", Rotate = 0, Text = false },
                ct),
            ["listBarcodes"] = async (c, ct) => await c.Barcodes.ListAsync(new BarcodeListOptions { Status = BarcodeListStatus.Trash, Query = "milk", Format = BarcodeFormat.Ean13, FolderId = "none", Limit = 5, Offset = 5 }, ct),
            ["createBarcode"] = async (c, ct) => await c.Barcodes.CreateAsync(
                new BarcodeInput
                {
                    Format = BarcodeFormat.Ean13,
                    Value = "5901234123457",
                    Title = "Milk",
                    Options = new BarcodeOptionsInput { Foreground = "#111111", ShowText = true, BarHeightMm = 15, QuietZone = 10, Scale = 4, Rotation = 180 },
                },
                ct),
            ["getBarcode"] = async (c, ct) => await c.Barcodes.GetAsync("bc1", ct),
            ["updateBarcode"] = async (c, ct) => await c.Barcodes.UpdateAsync("bc1", new BarcodeUpdate { Value = "5901234123457", FolderId = null }, ct),
            ["deleteBarcode"] = async (c, ct) => await c.Barcodes.DeleteAsync("bc1", ct),
            ["getSavedBarcodeImage"] = async (c, ct) => await c.Barcodes.ImageAsync("bc1", new BarcodeImageOptions { Type = BarcodeImageType.Pdf, Scale = 2 }, ct),
            ["createArt"] = async (c, ct) => await c.Art.CreateAsync(
                new ArtRequest { Text = "https://qrdx.dev", Prompt = "a lighthouse at dusk", Visibility = 55, Creativity = 40, Seed = 4294967295, Mode = ArtMode.Scene, Style = ArtStyle.Watercolor },
                ct),
        };

    /// <summary>The operations, for xUnit's theory data.</summary>
    public static TheoryData<string> Operations()
    {
        var data = new TheoryData<string>();
        foreach (var operation in ByOperation.Keys.OrderBy(name => name, StringComparer.Ordinal))
        {
            data.Add(operation);
        }

        return data;
    }
}
