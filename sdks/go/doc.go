// Package qrdx is a client for the QRdx REST API (https://qrdx.dev/docs/developers/rest-api):
// dynamic QR codes, their scans and path aliases, conversions, REST hooks,
// saved themes and barcodes, community frames and themes, AI QR art, and
// images of QR codes and barcodes drawn by the API.
//
// It draws nothing itself: every image comes from the API. It uses only the
// standard library.
//
//	client := qrdx.NewClient() // the key comes from QRDX_API_KEY
//	code, err := client.Codes.Create(ctx, qrdx.CodeInput{
//		DestinationURL: "https://example.com/menu",
//		Title:          "Menu",
//	}, nil)
//
// Every call takes a [context.Context] first. Errors from the API are
// [*APIError] values, which match sentinels such as [ErrNotFound] and
// [ErrRateLimited] with [errors.Is]. Lists come a page at a time (List) or
// as an iterator over every item (All).
//
// # Optional fields
//
// A field whose zero value is a value you might mean, such as false or 0, is
// a pointer: set it with [Ptr]. Strings and slices are left out of the
// request when empty. The few update fields that null clears (a code's title
// and domain, a barcode's title and folder) are [Nullable], so an update can
// leave them alone, set them, or clear them.
//
// # Keys
//
// Calls that need an API key fail with [ErrMissingAPIKey] before sending
// anything when the client has none. [Client.Render], [BarcodesService.Render],
// [BarcodesService.RenderPost] and the community calls send no key: the
// API limits them by IP address, and a key would only expose it. Render
// sends it only with a logo file id.
//
// # Retries
//
// A 429 is retried after its Retry-After (unless that is longer than the
// client's maximum wait, when the error is returned at once with its
// RetryAfter). A 5xx or a dropped connection is retried only for calls that
// are safe to repeat: reads, updates, deletes, and creates that carry an
// Idempotency-Key or are idempotent on the server.
//
// Webhook deliveries are checked with the [qrdx.dev/go/webhook] package.
package qrdx
