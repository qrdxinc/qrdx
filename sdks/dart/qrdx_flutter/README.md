# qrdx_flutter

QR codes in [QRdx](https://qrdx.dev)'s styles as a Flutter widget. `QrdxView` draws dot and eye shapes, gradients and logos natively with a `CustomPainter`, from the same drawing the [`qrdx`](https://pub.dev/packages/qrdx) package writes as SVG, and `QrdxExport` saves PNGs of any size. The package has no platform code; it was tested with `flutter test` and on the macOS desktop target.

## Install

```bash
flutter pub add qrdx_flutter
```

Flutter 3.22 or newer. `qrdx_flutter` re-exports `qrdx`, so the design types, the REST API client and the webhook verifier come with it.

## Show a code

```dart
import 'package:flutter/material.dart';
import 'package:qrdx_flutter/qrdx_flutter.dart';

class MenuCode extends StatelessWidget {
  const MenuCode({super.key});

  @override
  Widget build(BuildContext context) {
    return const SizedBox(
      width: 240,
      height: 240,
      child: QrdxView(
        data: 'https://qrdx.dev',
        design: QrdxDesign(
          bodyPattern: 'rounded',
          cornerEyePattern: 'gear',
          cornerEyeDotPattern: 'circle',
          fgColor: QrdxColor('#1d4ed8'),
          margin: 2,
        ),
      ),
    );
  }
}
```

`design` also takes the QRdx engine's design JSON as a `Map`, such as a design saved in the QRdx editor. The widget fills the largest square its constraints allow, or `size` when you pass one. It rebuilds the drawing only when `data` or the design changes.

## A logo

Put the logo in the design's `imageSettings`. Its `src` can be a data URL or a network URL; pass `logo` to load it from any `ImageProvider` instead, such as an asset:

```dart
QrdxView(
  data: 'https://qrdx.dev',
  design: const {
    'level': 'H',
    'imageSettings': {'src': 'logo', 'width': 28, 'height': 28, 'excavate': true},
  },
  logo: const AssetImage('assets/logo.png'),
)
```

The logo's space stays blank until the image has loaded. A logo that fails to load is reported to `FlutterError.onError` and the code is drawn without it. The logo is held to the code's error correction budget, as in every QRdx renderer: one too large for the level is drawn smaller, or left out when no size fits.

## Export a PNG

```dart
final png = await QrdxExport.png('https://qrdx.dev', design: design, pixels: 1024);
```

`QrdxExport.png` needs no widget on screen. It loads the logo first and throws `QrdxLogoException` if it can't, rather than saving a code without it. `QrdxExport.image` returns the `ui.Image` instead.

## What draws on the device

The widget draws what `qrdx` draws, parity tier T1: every body pattern, eye frame and eye centre, per-eye colours and shapes, solid colours and linear and radial gradients, `moduleScale`, the logo, `bgRadius` and `backdrop`. A design that uses frames, circle or heart shapes, halo, shadow, palettes, angular gradients, image fills, finishes or art throws `UnsupportedLocallyException` when the widget builds. Draw those with `QrdxClient().render(data, design: design, format: 'png')` and show the bytes with `Image.memory`.

Every T1 case of the conformance corpus of engine 0.0.69 was drawn at 256 px and compared with the engine's PNG (drawn by resvg): 198 cases, a median of 0% of pixels more than 64 levels apart, at most 0.88% (a logo, which the two rasterisers scale differently). Edges are anti-aliased by Skia or Impeller rather than resvg, so a few edge pixels differ.

## More

- Docs: [qrdx.dev/docs/developers/sdks/flutter](https://qrdx.dev/docs/developers/sdks/flutter)
- Example app: [`example/`](https://github.com/qrdxinc/qrdx/tree/main/sdks/dart/qrdx_flutter/example)
- Source: [`sdks/dart/qrdx_flutter`](https://github.com/qrdxinc/qrdx/tree/main/sdks/dart/qrdx_flutter)

MIT licence.
