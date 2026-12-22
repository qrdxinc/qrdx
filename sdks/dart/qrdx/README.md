# qrdx

QR codes in [QRdx](https://qrdx.dev)'s styles, drawn in pure Dart, plus a client for the QRdx REST API and a webhook verifier. It has no Flutter dependency, so it works on servers, in command-line tools and in Flutter apps. For a Flutter widget, use [`qrdx_flutter`](https://pub.dev/packages/qrdx_flutter), which draws with this package.

## Install

```bash
dart pub add qrdx
```

Dart 3.4 or newer (Flutter 3.22 or newer).

## Draw a code

```dart
import 'package:qrdx/qrdx.dart';

void main() {
  final code = QrdxCode('https://qrdx.dev', design: {
    'size': 512,
    'margin': 2,
    'bodyPattern': 'rounded',
    'cornerEyePattern': 'gear',
    'fgColor': {
      'type': 'linear',
      'angle': 45,
      'stops': [
        {'color': '#1d4ed8', 'offset': 0},
        {'color': '#7c3aed', 'offset': 100},
      ],
    },
  });
  print(code.svg); // the SVG markup
  print(code.symbol.version); // 2
  print(code.matrix.length); // modules across: 25
}
```

`design` takes the QRdx engine's design JSON as a `Map` (the same props as the JavaScript `qrdx` package and the editor's saved designs) or the typed `QrdxDesign`:

```dart
final code = QrdxCode('https://qrdx.dev', design: const QrdxDesign(
  bodyPattern: 'liquid',
  cornerEyePattern: 'rounded',
  fgColor: QrdxColor('#0f766e'),
  margin: 2,
));
```

- `code.svg` is the SVG, byte for byte what the JavaScript engine writes for the same design.
- `code.drawing` is the same drawing as a tree of `QrdxNode` elements (shapes, path data, gradients, the logo), which `qrdx_flutter` paints.
- `code.symbol` is the QR symbol: `version`, `level` (after the encoder's free raise), `mask` and `modules`.

PNG output needs a rasteriser: `qrdx_flutter`'s `QrdxExport.png`, or `QrdxClient.render(..., format: 'png')`.

## What draws on the device

This package draws parity tier T1 of the QRdx engine:

- encoding: every version, the levels L, M, Q and H, `exactLevel` and `autoLevel`;
- `size` and `margin`;
- colours as strings, `{type: 'solid'}`, linear and radial gradients, for the background, the dots, the eye frames and the eye centres, with per-eye colours (`eyeColors`) and `eyeGradient`;
- all 25 body patterns, 22 eye frames and 22 eye centres, with per-eye shapes (`eyeShapes`) and `moduleScale`;
- the logo (`imageSettings`), held to the code's error correction budget, with `excavate`, `padding`, `shape` and `plate`;
- `bgRadius` and `backdrop`.

Anything else throws `UnsupportedLocallyException`, which names what the design uses: frames, circle and heart shapes, halo, shadow, palettes, angular gradients and image fills (tier T2), and finishes, art and the retired eye shapes (tier T3). `QrdxClient.render` draws those through the API. `QrdxCode.unsupported(design)` tells you in advance.

Every T1 case of the conformance corpus of engine 0.0.69 (`sdks/conformance` in the QRdx repository) passes: 240 of 240, 198 with an SVG identical to the engine's and 42 that check the encoder only.

## The REST API

```dart
import 'dart:io';

import 'package:qrdx/qrdx.dart';

Future<void> main() async {
  final client = QrdxClient(apiKey: Platform.environment['QRDX_API_KEY']);
  try {
    final code = await client.createCode(const QrdxCodeInput(
      destinationUrl: 'https://example.com/menu',
      title: 'Spring menu',
    ));
    print(code.shortLink);

    await for (final c in client.listAllCodes(status: 'active')) {
      print('${c.title}: ${c.scanCount} scans');
    }

    final scans = await client.getCodeScans(code.id, range: '30d');
    print(scans.total);
  } on QrdxApiException catch (e) {
    print('${e.status} ${e.code}: ${e.message}');
  } finally {
    client.close();
  }
}
```

`QrdxClient` covers all 32 operations of the API (codes, scans, code health, path aliases, conversions, hooks, themes, barcodes, AI art, community items, the profile and the image endpoints). Create an API key in QRdx under Settings → API keys & apps.

- Errors are `QrdxApiException` subclasses by status (`QrdxValidationException`, `QrdxAuthenticationException`, `QrdxPaymentRequiredException`, `QrdxPermissionException`, `QrdxNotFoundException`, `QrdxConflictException`, `QrdxRateLimitException`, `QrdxServerException`, `QrdxRequestException`), each with the API's stable `code` (`QrdxErrorCode`), `message`, `data` and `docs`.
- A 429 is retried after `Retry-After`; a 5xx or a dropped connection is retried with backoff when the request is safe to repeat (GET, DELETE, PATCH, and POSTs with an idempotency key). `maxRetries` (2) sets how many times.
- `baseUrl` points the client at a self-hosted QRdx (`https://<host>/api/v1`).
- `createCodes` creates up to 1,000 codes in one request and returns each in full. `createCodesMinimal` sends `Prefer: return=minimal` and returns a `QrdxCodeSummary` per code instead: `id`, `slug`, `shortLink`, `defaultShortLink`, `nfcLink`, `destinationUrl`, `title`, `status` and `createdAt`, without the design or scans. A large batch answers faster that way and stays under the 4 MB a response can carry.

`render` draws any design, every tier included, through `GET /qr`, which needs no key:

```dart
final png = await QrdxClient().render('https://qrdx.dev',
    design: {'bodyPattern': 'circle', 'finish': 'gloss'}, format: 'png');
File('qr.png').writeAsBytesSync(png.bytes);
```

The API takes the fields of a saved theme there: logos go through `logoIcon` or `logoFileId`, not `imageSettings`.

## Webhooks

```dart
final ok = verifyWebhook(
  rawBody: body, // the request body as received, before JSON parsing
  signatureHeader: request.headers.value('x-qrdx-signature') ?? '',
  secret: Platform.environment['QRDX_WEBHOOK_SECRET']!,
);
```

`verifyWebhook` checks the `X-QRdx-Signature` header (`t=…,v1=…`, HMAC-SHA256 of `<t>.<raw body>`) and refuses timestamps more than five minutes old.

## More

- Docs: [qrdx.dev/docs/developers/sdks/dart](https://qrdx.dev/docs/developers/sdks/dart)
- REST API reference: [qrdx.dev/docs/developers/rest-api](https://qrdx.dev/docs/developers/rest-api)
- Source: [`sdks/dart/qrdx`](https://github.com/qrdxinc/qrdx/tree/main/sdks/dart/qrdx)

MIT licence. The encoder is a port of Project Nayuki's QR Code generator library (MIT).
