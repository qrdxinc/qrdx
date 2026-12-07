// QrdxView in a widget tree: sizing, the logo slot, refusals, and goldens
// for a handful of designs.

import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qrdx_flutter/qrdx_flutter.dart';

import 'support/tolerant_goldens.dart';

final String logoDataUrl = 'data:image/png;base64,'
    '${base64Encode(File('../../conformance/fixtures/logo.png').readAsBytesSync())}';

Widget _boxed(Widget child, {double width = 300, double height = 300}) =>
    Directionality(
      textDirection: TextDirection.ltr,
      child: Center(
        child: SizedBox(width: width, height: height, child: child),
      ),
    );

// Loose constraints up to width × height, so the view picks its own size
Widget _loose(Widget child, {double width = 300, double height = 300}) =>
    _boxed(Center(child: child), width: width, height: height);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(useTolerantGoldens);

  testWidgets('fills the shorter side of its constraints', (tester) async {
    await tester.pumpWidget(_loose(const QrdxView(data: 'https://qrdx.dev'),
        width: 320, height: 200));
    expect(tester.getSize(find.byType(CustomPaint).last), const Size(200, 200));
  });

  testWidgets('an explicit size wins', (tester) async {
    await tester.pumpWidget(_loose(const QrdxView(data: 'x', size: 120)));
    expect(tester.getSize(find.byType(CustomPaint).last), const Size(120, 120));
  });

  testWidgets('unbounded constraints use the design size', (tester) async {
    await tester.pumpWidget(const Directionality(
      textDirection: TextDirection.ltr,
      child: UnconstrainedBox(
        child: QrdxView(data: 'x', design: {'size': 150}),
      ),
    ));
    expect(tester.getSize(find.byType(CustomPaint).last), const Size(150, 150));
  });

  testWidgets('has a semantics label', (tester) async {
    await tester.pumpWidget(_boxed(const QrdxView(data: 'x')));
    expect(find.bySemanticsLabel('QR code'), findsOneWidget);
    await tester.pumpWidget(
        _boxed(const QrdxView(data: 'x', semanticLabel: 'Menu link')));
    expect(find.bySemanticsLabel('Menu link'), findsOneWidget);
  });

  testWidgets('repaints with a new drawing when the design changes',
      (tester) async {
    await tester.pumpWidget(
        _boxed(const QrdxView(data: 'x', design: {'bodyPattern': 'square'})));
    final first = tester
        .widget<CustomPaint>(find.byType(CustomPaint).last)
        .painter! as QrdxPainter;
    await tester.pumpWidget(
        _boxed(const QrdxView(data: 'x', design: {'bodyPattern': 'liquid'})));
    final second = tester
        .widget<CustomPaint>(find.byType(CustomPaint).last)
        .painter! as QrdxPainter;
    expect(identical(first.drawing, second.drawing), isFalse);
    expect(second.shouldRepaint(first), isTrue);
  });

  testWidgets('the logo is blank until it loads, then drawn', (tester) async {
    final design = {
      'level': 'H',
      'imageSettings': {
        'src': logoDataUrl,
        'width': 24,
        'height': 24,
        'excavate': true,
      },
    };
    await tester
        .pumpWidget(_boxed(QrdxView(data: 'https://qrdx.dev', design: design)));
    QrdxPainter painter() =>
        tester.widget<CustomPaint>(find.byType(CustomPaint).last).painter!
            as QrdxPainter;
    expect(painter().logo, isNull);
    // Decoding the data URL happens outside the fake clock
    await tester.runAsync(() async {
      for (var i = 0; i < 50 && painter().logo == null; i++) {
        await Future<void>.delayed(const Duration(milliseconds: 20));
        await tester.pump();
      }
    });
    expect(painter().logo, isNotNull);
    expect(painter().logo!.width, 48);
  });

  testWidgets('a design above T1 throws UnsupportedLocallyException',
      (tester) async {
    await tester.pumpWidget(_boxed(const QrdxView(data: 'x', design: {
      'frame': {'style': 'banner-bottom', 'text': 'Scan me'},
    })));
    expect(tester.takeException(), isA<UnsupportedLocallyException>());
  });

  group('goldens', () {
    final designs = <String, Object?>{
      'defaults': null,
      'liquid-gradient': {
        'bodyPattern': 'liquid',
        'cornerEyePattern': 'rounded',
        'cornerEyeDotPattern': 'rounded',
        'margin': 2,
        'fgColor': {
          'type': 'linear',
          'angle': 45,
          'stops': [
            {'color': '#1d4ed8', 'offset': 0},
            {'color': '#7c3aed', 'offset': 100},
          ],
        },
      },
      'dots-eye-colors': {
        'bodyPattern': 'random-dots',
        'cornerEyePattern': 'squircle',
        'cornerEyeDotPattern': 'flower',
        'eyeColors': {
          'topLeft': {'outer': '#dc2626', 'inner': '#111827'},
          'topRight': {
            'outer': {
              'type': 'radial',
              'stops': [
                {'color': '#059669', 'offset': 0},
                {'color': '#064e3b', 'offset': 100},
              ],
            },
          },
        },
        'bgColor': '#f8fafc',
        'margin': 3,
        'bgRadius': 0.2,
        'backdrop': '#0f172a',
      },
      'classy-scaled': {
        'bodyPattern': 'classy-rounded',
        'cornerEyePattern': 'leaf',
        'cornerEyeDotPattern': 'leaf',
        'moduleScale': 0.8,
        'fgColor': '#0f766e',
      },
    };
    designs.forEach((name, design) {
      testWidgets(name, (tester) async {
        await tester.pumpWidget(_boxed(
            RepaintBoundary(
              child: QrdxView(data: 'https://qrdx.dev/sdk', design: design),
            ),
            width: 256,
            height: 256));
        await expectLater(find.byType(RepaintBoundary).last,
            matchesGoldenFile('goldens/$name.png'));
      });
    });
  });

  test('QrdxExport.png writes a PNG of the chosen size', () async {
    final bytes = await QrdxExport.png('https://qrdx.dev', pixels: 300);
    expect(bytes.take(8), [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    final codec = await ui.instantiateImageCodec(bytes);
    final frame = await codec.getNextFrame();
    expect(frame.image.width, 300);
    expect(frame.image.height, 300);
  });

  test('QrdxExport loads a data-URL logo itself', () async {
    final code = QrdxCode('https://qrdx.dev', design: {
      'level': 'H',
      'imageSettings': {
        'src': logoDataUrl,
        'width': 24,
        'height': 24,
        'excavate': true,
      },
    });
    final image = await QrdxExport.image(code, pixels: 128);
    expect(image.width, 128);
    image.dispose();
  });

  test('QrdxExport says when a logo can not load', () async {
    final code = QrdxCode('https://qrdx.dev', design: {
      'imageSettings': {
        'src': 'data:image/png;base64,AAAA',
        'width': 12,
        'height': 12,
        'excavate': true,
      },
    });
    await expectLater(
        QrdxExport.image(code, pixels: 64), throwsA(isA<QrdxLogoException>()));
  });
}
