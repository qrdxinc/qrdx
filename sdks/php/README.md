# qrdx/qrdx

The [QRdx](https://qrdx.dev) REST API for PHP: dynamic QR codes, their scans and path aliases, conversions, REST hooks, saved themes and barcodes, the community library, AI QR art, and QR code and barcode images drawn by the API. It covers all 32 operations of the [API](https://qrdx.dev/docs/developers/rest-api) and checks webhook signatures.

```bash
composer require qrdx/qrdx
```

PHP 8.3 or later. The package draws nothing itself: every image comes from the API.

It sends requests through any [PSR-18](https://www.php-fig.org/psr/psr-18/) HTTP client you already have. When you don't pass one, [php-http/discovery](https://github.com/php-http/discovery) finds the one installed. If your project has none, Composer asks whether to trust php-http/discovery's plugin; say yes and it installs `symfony/http-client` and `nyholm/psr7` for you. Without the plugin (a non-interactive install, or `allow-plugins` saying no), install a client yourself:

```bash
composer require symfony/http-client nyholm/psr7
# or: composer require guzzlehttp/guzzle
```

## The client

```php
$client = new Qrdx\Client(); // reads QRDX_API_KEY

$code = $client->codes->create('https://example.com/menu', title: 'Spring menu');
echo $code->shortLink; // what the QR code encodes

$client->codes->update($code->id, destinationUrl: 'https://example.com/autumn');
```

`new Qrdx\Client(apiKey: …, baseUrl: …, httpClient: …, maxRetries: …, maxRetryWait: …)`: the key falls back to `QRDX_API_KEY`, the base URL to `QRDX_BASE_URL` and then `https://api.qrdx.dev/v1` (set it for a self-hosted deployment). `requestFactory:` and `streamFactory:` take PSR-17 factories, and `headers:` adds headers to every request.

The services follow the API's tags:

| | |
| --- | --- |
| `$client->codes` | `list`, `all`, `create`, `createMany`, `createManyMinimal`, `get`, `update`, `delete`, `scans`, `scanEvents`, `health` |
| `$client->aliases` | `list`, `add`, `delete` |
| `$client->conversions` | `create` |
| `$client->hooks` | `list`, `create`, `get`, `delete`, `samples` |
| `$client->themes` | `list`, `get` |
| `$client->barcodes` | `render`, `list`, `all`, `create`, `get`, `update`, `delete`, `image` |
| `$client->community` | `list`, `all`, `get` |
| `$client->art` | `create`, `createPng` |
| `$client` | `render`, `me` |

Arguments are named, with the API's own names (`destinationUrl`, `domainId`). Answers are readonly objects (`Qrdx\Model\Code`, `Barcode`, `ScanAnalytics`…) with typed properties; dates are `DateTimeImmutable`. A design (`style`) stays an array in the API's JSON shape, the same as a saved theme's or the editor's.

`$client->codes->createManyMinimal($codes)` sends `Prefer: return=minimal` and returns a `Qrdx\Model\CodeSummary` per code: `id`, `slug`, `shortLink`, `defaultShortLink`, `nfcLink`, `destinationUrl`, `title`, `status` and `createdAt`, without the design or scans. A large batch answers faster that way and stays under the 4 MB a response can carry; `codes->get()` returns a code in full.

The update methods send only the arguments you pass. `null` clears a field that can be cleared (a code's title or custom domain, a barcode's title or folder):

```php
$client->codes->update($id, title: null, archived: true);
```

## Errors

Every exception the client and `Qrdx\Webhook` throw implements `Qrdx\Exception\QrdxException`. An error answer from the API is a `Qrdx\Exception\ApiException`, with one subclass per status:

| Status | Exception |
| --- | --- |
| 400 | `BadRequestException` |
| 401 | `AuthenticationException` |
| 402 | `PaymentRequiredException` |
| 403 | `PermissionDeniedException` |
| 404 | `NotFoundException` |
| 409 | `ConflictException` |
| 413 | `PayloadTooLargeException` |
| 415 | `UnsupportedMediaTypeException` |
| 422 | `UnprocessableEntityException` |
| 429 | `RateLimitException` |
| 5xx | `ServerException` |

Each carries `$status`, the API's stable `$errorCode` (such as `VALIDATION_ERROR`), `$errorMessage`, the whole error `$body` (validation details are in `$body['data']['details']`), the response `$headers` and `$retryAfter` in seconds.

```php
try {
    $client->codes->get($id);
} catch (Qrdx\Exception\NotFoundException) {
    // gone
} catch (Qrdx\Exception\RateLimitException $e) {
    error_log("Rate limited; try again in {$e->retryAfter} s");
}
```

A call that needs a key throws `MissingApiKeyException` before sending anything when the client has none. A request that got no answer throws `ConnectionException`, with the HTTP client's exception as `getPrevious()`.

**Retries.** A 429 is retried after its `Retry-After`, unless that's longer than `maxRetryWait` (60 seconds), when the exception comes at once. A 5xx or a dropped connection is retried only where repeating is safe: reads, updates, deletes, `codes->create`, `createMany` and `createManyMinimal` (each call sends an `Idempotency-Key`), `aliases->add`, `conversions->create` with an `id`, `barcodes->render` and `art`. `maxRetries` (2) sets how many times.

**Timeouts** belong to your HTTP client. AI art takes up to a minute and a half, so give the client a timeout of at least 90 seconds if you call `$client->art`.

## Lists

`list()` returns one `Qrdx\Page` (`limit` and `offset`, with the list's `total`); `all()` is a generator that fetches page after page as you iterate:

```php
foreach ($client->codes->all(status: 'all') as $code) {
    echo $code->slug, ' ', $code->scanCount, "\n";
}
```

`$client->codes->scanEvents($id, range: '30d')` walks a code's individual scans, newest first.

## Images

`$client->render()` draws a QR code through `GET /qr` and returns a `Qrdx\Image`: its `$bytes` and `$contentType`. No key is needed, and none is sent, unless you pass `logoFileId` (a logo uploaded to your workspace).

```php
$image = $client->render('https://example.com', [
    'cornerEyePattern' => 'leaf',
    'fgColor' => '#1d4ed8',
], format: 'png', size: 1024, frame: 'banner-bottom', frameText: 'Scan me');
$image->save('code.png');
```

Fields the style leaves out take the engine's defaults (circle dots, gear eyes, circle centres, margin 0, level Q), the look QRdx's own libraries draw; `engineDefaults: false` leaves them to `GET /qr`'s own (square shapes, margin 4). With `item:` (a community frame or theme), no defaults are sent, so the item's design shows and only the fields you give change it.

`$client->barcodes->render()` draws barcodes the same way (`method: 'POST'` keeps the data out of URLs), `$client->barcodes->image()` draws a saved one, and `$client->art->createPng()` returns AI art as PNG bytes.

## Webhooks

`Qrdx\Webhook` checks a delivery's `X-QRdx-Signature` header, reading it exactly as QRdx's own check does:

```php
$payload = file_get_contents('php://input');
$header = $_SERVER['HTTP_X_QRDX_SIGNATURE'] ?? null;

try {
    $event = Qrdx\Webhook::constructEvent($payload, $header, getenv('QRDX_WEBHOOK_SECRET'));
} catch (Qrdx\Exception\InvalidSignatureException $e) {
    http_response_code(400);
    exit;
}

if ($event->type === 'scan.created') {
    // $event->data['scans'] …
}
http_response_code(204);
```

`Webhook::verify($payload, $header, $secret)` throws `InvalidSignatureException` (its message says what was wrong) and `isValid()` returns a bool. Pass the raw body, before any JSON parsing. Timestamps more than five minutes from now are refused (`tolerance:` changes that). `Webhook::sign($payload, $secret)` makes a header for your own tests.

## Versions

This is 0.0.1. Versions stay 0.0.x until QRdx calls 1.0, and each is listed in [CHANGELOG.md](CHANGELOG.md).

The package is developed in [qrdxinc/qrdx](https://github.com/qrdxinc/qrdx/tree/main/sdks/php), under `sdks/php`; [qrdxinc/qrdx-php](https://github.com/qrdxinc/qrdx-php) is a read-only copy that Packagist installs from. Report issues and send pull requests to qrdxinc/qrdx.

MIT licence ([LICENSE](LICENSE)).
