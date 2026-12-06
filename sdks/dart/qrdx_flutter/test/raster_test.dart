// The painter against the corpus PNGs: every drawn T1 case rendered at
// 256 px by QrdxExport and compared with sdks/conformance/cases/<id>.png
// (drawn by resvg). Anti-aliasing differs between the two rasterisers, so
// this measures how far apart they are; the SVG itself is checked exactly
// by package:qrdx's conformance test.

import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter_test/flutter_test.dart';
import 'package:qrdx_flutter/qrdx_flutter.dart';

/// A pixel differs when a channel is more than this many levels off
/// (the corpus's own rule).
const int channelTolerance = 64;

/// Share of pixels a case may differ in. The corpus allows 0.1% between
/// resvg renders of the same SVG; Skia's anti-aliasing puts edge pixels a
/// little elsewhere. Measured on engine 0.0.69's corpus (macOS, Flutter
/// 3.47): at most 0.34% without a logo, so 0.5%; a logo image is resampled
/// differently too (0.88% at most), so 1% for the cases with one.
const double shapeTolerance = 0.005;

/// See [shapeTolerance].
const double logoTolerance = 0.01;

Future<ui.Image> _decode(Uint8List bytes) async {
  final codec = await ui.instantiateImageCodec(bytes);
  return (await codec.getNextFrame()).image;
}

Future<Uint8List> _rgba(ui.Image image) async =>
    (await image.toByteData(format: ui.ImageByteFormat.rawStraightRgba))!
        .buffer
        .asUint8List();

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final dir = Directory('../../conformance');
  final manifest =
      jsonDecode(File('${dir.path}/manifest.json').readAsStringSync())
          as Map<String, Object?>;
  final results = <String, double>{};

  for (final entry
      in (manifest['cases']! as List).cast<Map<String, Object?>>()) {
    if (entry['tier'] != 'T1' ||
        (entry['features']! as List).contains('matrix-only')) {
      continue;
    }
    final id = entry['id']! as String;
    test(id, () async {
      final c =
          jsonDecode(File('${dir.path}/cases/$id.json').readAsStringSync())
              as Map<String, Object?>;
      final input = c['input']! as Map<String, Object?>;
      final code = QrdxCode(input['value']! as String,
          design: input['design']! as Map<String, Object?>);
      final expected =
          await _decode(File('${dir.path}/cases/$id.png').readAsBytesSync());
      expect(expected.width, 256);
      final ours = await QrdxExport.image(code, pixels: expected.width);
      expect(ours.height, expected.height);
      final a = await _rgba(ours);
      final b = await _rgba(expected);
      var differing = 0;
      for (var i = 0; i < a.length; i += 4) {
        for (var k = 0; k < 4; k++) {
          if ((a[i + k] - b[i + k]).abs() > channelTolerance) {
            differing++;
            break;
          }
        }
      }
      final share = differing / (a.length / 4);
      results[id] = share;
      ours.dispose();
      expected.dispose();
      final hasLogo = (entry['features']! as List).contains('imageSettings');
      expect(share, lessThanOrEqualTo(hasLogo ? logoTolerance : shapeTolerance),
          reason: '$id: ${(share * 100).toStringAsFixed(3)}% of pixels differ');
    });
  }

  tearDownAll(() {
    if (results.isEmpty) {
      return;
    }
    final shares = results.values.toList()..sort();
    double pct(double v) => v * 100;
    final within01 = shares.where((s) => s <= 0.001).length;
    final worst = results.entries.toList()
      ..sort((x, y) => y.value.compareTo(x.value));
    // ignore: avoid_print
    print('Raster check: ${results.length} cases at 256 px; differing pixels '
        'median ${pct(shares[shares.length ~/ 2]).toStringAsFixed(3)}%, '
        'max ${pct(shares.last).toStringAsFixed(3)}%; '
        '$within01 within the corpus\'s 0.1%. Worst: '
        '${worst.take(5).map((e) => '${e.key} ${pct(e.value).toStringAsFixed(3)}%').join(', ')}');
  });
}
