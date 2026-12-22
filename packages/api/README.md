# @qrdx/api

A typed client for the [QRdx REST API](https://qrdx.dev/docs/developers/rest-api): dynamic QR codes, scans, path aliases, conversions, REST hooks, themes, barcodes, community items, AI art and QR images, plus the webhook signature check. It has no dependencies and needs only `fetch` and Web Crypto, so it runs on Node 22 and later, Bun, Deno, browsers, Cloudflare Workers and Vercel's edge runtime.

It's an API client only: it draws nothing locally. To draw codes on the device, use [`qrdx`](https://www.npmjs.com/package/qrdx) (web) or [`@qrdx/react-native`](https://www.npmjs.com/package/@qrdx/react-native).

Docs: https://qrdx.dev/docs/developers/sdks/typescript

```bash
npm install @qrdx/api
```

## Use

```ts
import { Qrdx } from "@qrdx/api";

const qrdx = new Qrdx({ apiKey: process.env.QRDX_API_KEY });

const code = await qrdx.codes.create({
  destinationUrl: "https://example.com/menu",
  title: "Spring menu",
});
console.log(code.shortLink); // what the printed QR code encodes

await qrdx.codes.update(code.id, { destinationUrl: "https://example.com/autumn" });

for await (const each of qrdx.codes.iterate({ status: "active" })) {
  console.log(each.title, each.scanCount);
}
```

The key is an [API key](https://qrdx.dev/docs/developers/api-keys) (`qrdx_…`) or an OAuth access token. Without `apiKey`, the client reads `QRDX_API_KEY` where `process.env` exists. **Never put an API key in code that runs in a browser**: anyone can read it there. Call the API from your server, or use only the calls that need no key (`render`, `barcodes.render`, `community`) in the browser.

| Option | Default | What it does |
| --- | --- | --- |
| `apiKey` | `QRDX_API_KEY` | The key or token sent as `Authorization: Bearer …` |
| `baseUrl` | `QRDX_BASE_URL`, then `https://api.qrdx.dev/v1` | The API's address, for a self-hosted deployment |
| `fetch` | the global `fetch` | The fetch to use |
| `timeout` | `60000` | Milliseconds each attempt may take (AI art gets at least 90,000) |
| `maxRetries` | `2` | Retries after a 429, and after a 5xx or a dropped connection where repeating is safe |
| `maxRetryWait` | `60000` | The longest `Retry-After` waited out, in milliseconds; a longer one throws at once |
| `headers` | none | Headers sent with every request |

Every method takes request options as its last argument: `signal` (an `AbortSignal`), `timeout`, `maxRetries` and `headers`.

## Methods

| Group | Methods |
| --- | --- |
| `qrdx.render(value, options)` | A QR code image from `GET /qr`: any design, as SVG, PNG, WebP, GIF, BMP, ICO, TIFF or EPS. No key needed, except for a logo uploaded to the workspace (`logoFileId`) |
| `qrdx.codes` | `list`, `iterate`, `create`, `createMany`, `createManyMinimal`, `get`, `update`, `delete`, `scans`, `iterateScanEvents` |
| `qrdx.aliases` | `list`, `add`, `delete` |
| `qrdx.conversions` | `create` |
| `qrdx.hooks` | `list`, `create`, `get`, `delete`, `samples` |
| `qrdx.themes` | `list`, `get`, `brandKit` |
| `qrdx.barcodes` | `render` (no key), `list`, `iterate`, `create`, `get`, `update`, `delete`, `image` |
| `qrdx.community` | `list`, `iterate`, `get` (no key) |
| `qrdx.art` | `create`, `createPng` |
| `qrdx.me()` | The user the key acts for |

Inputs and results are the API's own JSON, typed from its [OpenAPI document](https://qrdx.dev/openapi.json): `Code`, `CodeSummary`, `CreateCodeInput`, `UpdateCodeInput`, `Style`, `ColorConfig`, `ScanAnalytics`, `Hook`, `WebhookEvent`, `Barcode`, `Theme` and the rest are exported as types. Hooks and webhook events use snake_case, as the API sends them.

Lists come back as a `Page` (`data`, `total`, `limit`, `offset`, `hasMore`); the `iterate` methods are async iterators over every page.

## Images

`render`, `barcodes.render`, `barcodes.image` and `art.createPng` return an `Image`: its bytes as `data` (a `Uint8Array`), its `contentType`, `text()` for SVG and EPS, and `blob()`.

```ts
import { writeFile } from "node:fs/promises";

const png = await qrdx.render("https://qrdx.dev", {
  format: "png",
  size: 1024,
  style: { bodyPattern: "rounded", fgColor: "#1d4ed8" },
});
await writeFile("code.png", png.data);
```

The design goes to `GET /qr` as its `style`. Fields it leaves out take the `qrdx` engine's defaults (circle dots, gear eyes, circle eye centres, margin 0, level Q), so the API draws what `qrdx` draws; pass `engineDefaults: false` for the API's own (square shapes, margin 4). With `item` (a community frame or theme), the item's design is used as it is.

## Errors

An error answer throws a subclass of `APIError` for its status: `BadRequestError`, `AuthenticationError`, `PaymentRequiredError`, `PermissionDeniedError`, `NotFoundError`, `ConflictError`, `PayloadTooLargeError`, `UnsupportedMediaTypeError`, `UnprocessableEntityError`, `RateLimitError` or `InternalServerError`. Each has the HTTP `status`, the API's stable `code` (listed on the [errors page](https://qrdx.dev/docs/developers/errors)), the whole `body`, the response `headers` and `retryAfter` in seconds.

```ts
import { NotFoundError, RateLimitError } from "@qrdx/api";

try {
  await qrdx.codes.get("cm5unknown");
} catch (error) {
  if (error instanceof NotFoundError) console.log("No such code");
  else if (error instanceof RateLimitError) console.log(`Try again in ${error.retryAfter} s`);
  else throw error;
}
```

A call that needs a key throws `MissingAPIKeyError` before any request when the client has none. A network failure throws `APIConnectionError`, and a timeout `APITimeoutError`, after any retries. An aborted call rejects with the signal's reason. Every error the package throws is a `QrdxError`.

`codes.create`, `codes.createMany` and `codes.createManyMinimal` send an `Idempotency-Key` (a new UUID per call, or `idempotencyKey`), so a retry after a timeout never creates codes twice.

`codes.createManyMinimal` sends `Prefer: return=minimal` and returns a `CodeSummary` for each code: its `id`, `slug`, `shortLink`, `defaultShortLink`, `nfcLink`, `destinationUrl`, `title`, `status` and `createdAt`, without its design or scans. A large batch answers faster that way and stays under the 4 MB a response can carry; `codes.get` returns a code in full.

## Webhooks

`verifyWebhook` checks a delivery's `X-QRdx-Signature` header against the raw body and your signing secret, the way QRdx's own check reads it; `constructEvent` checks it and returns the parsed event, or throws `InvalidSignatureError` saying why. Both run on Web Crypto, so they work in edge functions. `@qrdx/api/webhooks` has them on their own.

```ts
import { constructEvent, InvalidSignatureError } from "@qrdx/api/webhooks";

export async function POST(request: Request) {
  const body = await request.text(); // the raw body, before any JSON parsing
  try {
    const event = await constructEvent(
      body,
      request.headers.get("X-QRdx-Signature"),
      process.env.QRDX_WEBHOOK_SECRET!,
    );
    if (event.type === "scan.created") console.log(event.data);
  } catch (error) {
    if (error instanceof InvalidSignatureError) return new Response(null, { status: 400 });
    throw error;
  }
  return new Response(null, { status: 204 });
}
```

Timestamps more than five minutes from now are refused (`tolerance`, in seconds). `signWebhook(body, secret)` signs a body as QRdx does, for your tests.

## Versions

The package stays at 0.0.x until QRdx calls it 1.0, and any 0.0.x release may change its API: pin the exact version you test with. Its types come from the API's OpenAPI document as it was when that version was built.

## Licence

MIT. See [LICENSE](LICENSE).
