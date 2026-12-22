# qrdx for Ruby

The [QRdx](https://qrdx.dev) REST API for Ruby: dynamic QR codes, their scans and path aliases, conversions, REST hooks, saved themes and barcodes, the community library, AI QR art, and QR code and barcode images drawn by the API. It covers all 32 operations of the [API](https://qrdx.dev/docs/developers/rest-api), checks webhook signatures, and depends on nothing outside Ruby's standard library (`net/http`, `json`, `openssl`).

```bash
gem install qrdx
# or, with Bundler
bundle add qrdx
```

Ruby 3.3 or later. The gem draws nothing itself: every image comes from the API (`GET /qr`).

## The client

```ruby
require "qrdx"

client = Qrdx::Client.new # reads QRDX_API_KEY

code = client.codes.create(
  destination_url: "https://example.com/menu",
  title: "Menu",
  style: { body_pattern: "rounded", fg_color: "#1d4ed8", margin: 2 }
)
code.short_link # what the QR code encodes
```

`Qrdx::Client.new` takes `api_key:` (else `QRDX_API_KEY`), `base_url:` (else `QRDX_BASE_URL`, else `https://api.qrdx.dev/v1`), `max_retries:` (2), `max_retry_wait:` (60 seconds), `timeout:` (60 seconds per attempt; AI art gets at least 90) and `headers:`. A client keeps no state between requests, so threads can share one.

The resources follow the API's tags. Arguments are keywords in snake_case; ids are positional.

| | |
| --- | --- |
| `client.codes` | `list`, `each`, `create`, `create_many`, `create_many_minimal`, `get`, `update`, `delete`, `scans`, `each_scan_event`, `health` |
| `client.aliases` | `list`, `add`, `delete` |
| `client.conversions` | `create` |
| `client.hooks` | `list`, `create`, `get`, `delete`, `samples` |
| `client.themes` | `list`, `get` |
| `client.barcodes` | `render`, `list`, `each`, `create`, `get`, `update`, `delete`, `image` |
| `client.community` | `list`, `each`, `get` |
| `client.art` | `create`, `create_png` |
| `client` | `render`, `me` |

In `update` calls, only the keywords you pass are sent, and `nil` clears a field the API lets you clear (`client.codes.update(id, title: nil)`).

`client.codes.create_many_minimal(codes)` sends `Prefer: return=minimal` and returns a `Qrdx::CodeSummary` per code: `id`, `slug`, `short_link`, `default_short_link`, `nfc_link`, `destination_url`, `title`, `status` and `created_at`, without the design or scans. A large batch answers faster that way and stays under the 4 MB a response can carry; `codes.get` returns a code in full.

### Answers

Answers are frozen `Data` objects with snake_case readers (`code.short_link`, `scans.countries.first.value`), so they compare by value and work with pattern matching. `raw` is the API's own hash, with its camelCase keys and any field this version doesn't know yet, and `[]` reads it by the API's name (`code["shortLink"]`).

A design (`style`) stays a Hash in the API's camelCase shape, so a theme's or a code's style goes back to `create` or `render` as it is. Where you write one, top-level keys and per-eye keys may also be snake_case Symbols (`body_pattern:`, `eye_colors: { top_left: … }`).

## Errors

The API's errors are `Qrdx::APIError`s, one class per status, with the `status`, the API's stable `code` (such as `"VALIDATION_ERROR"`), its `message`, the whole `body`, the response `headers` and `retry_after`:

```ruby
begin
  client.codes.get(id)
rescue Qrdx::NotFoundError
  # 404
rescue Qrdx::RateLimitError => e
  logger.warn("rate limited; retry in #{e.retry_after} s")
end
```

`BadRequestError` (400), `AuthenticationError` (401), `PaymentRequiredError` (402), `PermissionDeniedError` (403), `NotFoundError` (404), `ConflictError` (409), `PayloadTooLargeError` (413), `UnsupportedMediaTypeError` (415), `UnprocessableEntityError` (422), `RateLimitError` (429) and `InternalServerError` (any 5xx). A call that needs a key raises `Qrdx::MissingAPIKeyError` before sending anything when the client has none. A request that got no answer raises `Qrdx::ConnectionError`, whose `cause` is the network error. Every error is a `Qrdx::Error`.

Retries: a 429 is retried after its `Retry-After`, unless that's longer than `max_retry_wait`, when the error is raised at once. A 5xx or a dropped connection is retried only where repeating is safe: reads, updates, deletes, `codes.create`, `create_many` and `create_many_minimal` (each call sends an `Idempotency-Key`), `aliases.add`, `conversions.create` with an `id:`, `barcodes.render(method: :post)` and `art`.

## Lists

`list` returns one `Qrdx::Page` (`limit:` and `offset:`, with `total` and `more?`). `each` walks every page, fetching each one only when it's needed; without a block it returns an `Enumerator`:

```ruby
client.codes.each(status: "all") { |code| puts "#{code.slug} #{code.scan_count}" }

busiest = client.codes.each.lazy.select { |code| code.scan_count > 100 }.first(10)
```

`client.codes.each_scan_event(id, range: "30d")` walks a code's individual scans, newest first.

## Images

`client.render` draws a QR code through `GET /qr` and returns a `Qrdx::Image`: the bytes (`data`) and their `content_type`. It sends no API key (the API limits renders by IP address) unless you pass `logo_file_id:`.

```ruby
image = client.render(
  "https://example.com",
  format: "png", size: 1024, frame: "banner-bottom", frame_text: "Scan me",
  corner_eye_pattern: "leaf", corner_eye_dot_pattern: "leaf"
)
image.save("code.png")
```

The design is the second argument (a Hash) or keywords, or both. Fields it leaves out take the engine's defaults (circle dots, gear eyes, circle centres, margin 0, level Q), the look QRdx's own libraries draw; `engine_defaults: false` leaves them to `GET /qr`'s own (square shapes, margin 4). With `item:` (a community frame or theme), no defaults are sent, so the item's design shows with only the fields you give changed.

`client.barcodes.render` draws barcodes the same way (`method: :post` keeps the data out of URLs), and `client.art.create_png` returns AI art as PNG bytes.

## Webhooks

`Qrdx::Webhook` checks the `X-QRdx-Signature` header of a delivery, as QRdx's own check reads it. Pass the raw body, before any JSON parsing:

```ruby
class QrdxWebhooksController < ApplicationController
  skip_forgery_protection

  def create
    event = Qrdx::Webhook.construct_event(
      request.raw_post, request.headers[Qrdx::Webhook::HEADER], ENV.fetch("QRDX_WEBHOOK_SECRET")
    )
    Rails.logger.info("#{event.type} #{event.id}")
    head :no_content
  rescue Qrdx::InvalidSignatureError => e
    render plain: e.message, status: :bad_request
  end
end
```

`Qrdx::Webhook.verify!` raises `Qrdx::InvalidSignatureError` (the message says why); `valid?` returns true or false; `sign` makes a header for your own tests. Timestamps more than `tolerance:` seconds (300) from now are refused.

## Adapters

Requests go through `Qrdx::NetHTTPAdapter`, one Net::HTTP connection per request. Pass `adapter:` to send them another way: any object with `call(verb:, url:, headers:, body:, timeout:)` that returns a `Qrdx::Response` (`status`, `headers`, `body`) and raises `Qrdx::ConnectionError` when it gets no answer.

## Types

RBS signatures ship in `sig/`. They're checked against the code with Steep.

## Development

```bash
cd sdks/ruby
bundle install
bundle exec rake          # RuboCop, Steep and the tests
```

The tests never call the live API: they run against a mock built from `apps/app/public/openapi.json`, which answers with the document's examples and checks every request against its schemas, so they run inside the [qrdx repository](https://github.com/qrdxinc/qrdx). The webhook tests replay cases answered by the server's own check (`test/fixtures/webhook-cases.ts`).

Releases are tagged `ruby-vX.Y.Z`, matching `Qrdx::VERSION`.

MIT licensed (`LICENSE`).
