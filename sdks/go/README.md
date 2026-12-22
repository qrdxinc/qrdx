# qrdx.dev/go

The [QRdx](https://qrdx.dev) REST API for Go: dynamic QR codes, their scans and path aliases, conversions, REST hooks, saved themes and barcodes, the community library, AI QR art, and QR code and barcode images drawn by the API. It covers all 32 operations of the [API](https://qrdx.dev/docs/developers/rest-api), checks webhook signatures, and uses only the standard library.

```bash
go get qrdx.dev/go
```

Go 1.26 or later. The module draws nothing itself: every image comes from the API (`GET /qr`).

## The client

```go
import qrdx "qrdx.dev/go"

client := qrdx.NewClient() // reads QRDX_API_KEY

code, err := client.Codes.Create(ctx, qrdx.CodeInput{
	DestinationURL: "https://example.com/menu",
	Title:          "Menu",
	Style: &qrdx.Style{
		BodyPattern: "rounded",
		FgColor:     qrdx.Color("#1d4ed8"),
		Margin:      qrdx.Ptr(2.0),
	},
}, nil)
if err != nil {
	return err
}
fmt.Println(code.ShortLink) // what the QR code encodes
```

Options: `WithAPIKey` (else `QRDX_API_KEY`), `WithBaseURL` (else `QRDX_BASE_URL`, else `https://api.qrdx.dev/v1`), `WithHTTPClient`, `WithMaxRetries` (2), `WithMaxRetryWait` (60 seconds) and `WithUserAgent`. Every call takes a `context.Context` first.

The services follow the API's tags:

| | |
| --- | --- |
| `client.Codes` | `List`, `All`, `Create`, `CreateMany`, `CreateManyMinimal`, `Get`, `Update`, `Delete`, `Scans`, `ScanEvents`, `Health` |
| `client.Aliases` | `List`, `Add`, `Delete` |
| `client.Conversions` | `Create` |
| `client.Hooks` | `List`, `Create`, `Get`, `Delete`, `Samples` |
| `client.Themes` | `List`, `Get` |
| `client.Barcodes` | `Render`, `RenderPost`, `List`, `All`, `Create`, `Get`, `Update`, `Delete`, `Image` |
| `client.Community` | `List`, `All`, `Get` |
| `client.Art` | `Create`, `CreatePNG` |
| `client` | `Render`, `Me` |

`Codes.CreateManyMinimal` sends `Prefer: return=minimal` and returns a `[]qrdx.CodeSummary`: each code's `ID`, `Slug`, `ShortLink`, `DefaultShortLink`, `NFCLink`, `DestinationURL`, `Title`, `Status` and `CreatedAt`, without its design or scans. A large batch answers faster that way and stays under the 4 MB a response can carry; `Codes.Get` returns a code in full.

### Optional fields

A field whose zero value you might mean, such as `false` or `0`, is a pointer: set it with `qrdx.Ptr(0.0)`. Strings and slices are left out of the request when empty. The update fields that `null` clears (a code's title and domain, a saved barcode's title and folder) are `qrdx.Nullable`: leave them alone, `qrdx.Set("Menu")`, or `qrdx.Clear[string]()`.

Pointers, because `encoding/json` reads and writes them with no extra code and `nil` reads as "not set". `Nullable` exists only where an update needs a third state.

### Colours

A colour field of `Style` is a `qrdx.Paint`: `qrdx.Color("#0f172a")`, `qrdx.SolidColor`, `qrdx.LinearGradient`, `qrdx.RadialGradient`, `qrdx.AngularGradient`, `qrdx.ImagePaint` or `qrdx.PalettePaint`. Read from the API, a paint comes back as the same types, so a type switch tells them apart.

## Errors

The API's errors are `*qrdx.APIError` values with the status, the API's stable `Code` (such as `VALIDATION_ERROR`), the `Message`, the error's `Data`, the whole `Body`, the response `Header` and `RetryAfter`. They match sentinels with `errors.Is`:

```go
_, err := client.Codes.Get(ctx, id)
switch {
case errors.Is(err, qrdx.ErrNotFound):
	// 404
case errors.Is(err, qrdx.ErrRateLimited):
	var apiErr *qrdx.APIError
	errors.As(err, &apiErr)
	log.Printf("retry in %v", apiErr.RetryAfter)
}
```

`ErrBadRequest`, `ErrUnauthorized`, `ErrPaymentRequired`, `ErrForbidden`, `ErrNotFound`, `ErrConflict`, `ErrPayloadTooLarge`, `ErrUnsupportedMediaType`, `ErrUnprocessable`, `ErrRateLimited` and `ErrServer` (any 5xx). A call that needs a key returns `qrdx.ErrMissingAPIKey` before sending anything when the client has none. A request that got no answer is a `*qrdx.ConnectionError`, which unwraps to its cause (`context.DeadlineExceeded`, say).

Retries: a 429 is retried after its `Retry-After`, unless that's longer than `WithMaxRetryWait`, when the error comes back at once. A 5xx or a dropped connection is retried only where repeating is safe: reads, updates, deletes, `Codes.Create`, `CreateMany` and `CreateManyMinimal` (each call sends an `Idempotency-Key`), `Aliases.Add`, `Conversions.Create` with an `ID`, `Barcodes.RenderPost` and `Art`.

## Lists

`List` returns one page (`limit` and `offset`); `All` returns an iterator over every item:

```go
for code, err := range client.Codes.All(ctx, &qrdx.CodeListParams{Status: "all"}) {
	if err != nil {
		return err
	}
	fmt.Println(code.Slug, code.ScanCount)
}
```

`client.Codes.ScanEvents(ctx, id, qrdx.Range30Days, 0)` walks a code's individual scans, newest first.

## Images

`client.Render` draws a QR code through `GET /qr` and returns the bytes and their content type. It sends no API key (the API limits renders by IP address) unless you pass a `LogoFileID`.

```go
image, err := client.Render(ctx, "https://example.com", &qrdx.RenderParams{
	Style:     &qrdx.Style{CornerEyePattern: "leaf", CornerEyeDotPattern: "leaf"},
	Format:    qrdx.FormatPNG,
	Size:      1024,
	Frame:     "banner-bottom",
	FrameText: "Scan me",
})
if err != nil {
	return err
}
err = os.WriteFile("code.png", image.Data, 0o644)
```

Fields the style leaves out take the engine's defaults (circle dots, gear eyes, circle centres, margin 0, level Q), the look QRdx's own libraries draw; `APIDefaults: true` leaves them to `GET /qr`'s own (square shapes, margin 4). With `Item` (a community frame or theme), the item's design shows instead.

`client.Barcodes.Render` and `RenderPost` draw barcodes the same way, and `client.Art.CreatePNG` returns AI art as PNG bytes.

## Webhooks

`qrdx.dev/go/webhook` checks the `X-QRdx-Signature` header of a delivery, as QRdx's own check reads it:

```go
func handle(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
	if err != nil {
		http.Error(w, "can't read the body", http.StatusBadRequest)
		return
	}
	event, err := webhook.ConstructEvent(body, r.Header.Get(webhook.SignatureHeader), secret)
	if err != nil {
		http.Error(w, "bad signature", http.StatusBadRequest)
		return
	}
	log.Println(event.Type, event.ID)
	w.WriteHeader(http.StatusNoContent)
}
```

`webhook.Verify` returns the error alone; every error matches `webhook.ErrInvalidSignature`. `webhook.Sign` makes a header for your own tests.

## Development

```bash
cd sdks/go
go vet ./...
golangci-lint run ./...
go test -race ./...
```

The tests never call the live API: they run against a mock built from `apps/app/public/openapi.json`, which answers with the document's examples and checks every request against its schemas, so they run inside the [qrdx repository](https://github.com/qrdxinc/qrdx).

Releases are tagged `sdks/go/vX.Y.Z`, matching `Version` in `client.go`.

MIT licensed (`LICENSE`).
