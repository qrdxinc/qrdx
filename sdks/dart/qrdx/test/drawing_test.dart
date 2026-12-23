// The number formatting and id rules from sdks/conformance/README.md, the
// typed design, and what QrdxCode refuses.

import 'package:qrdx/qrdx.dart';
import 'package:qrdx/src/js.dart';
import 'package:test/test.dart';

import 'support/corpus.dart';

void main() {
  test('fmt follows the corpus README table', () {
    final table = <double, String>{
      12.345678901234567: '12.346',
      4.5: '4.5',
      4.0: '4',
      0.0005: '0.001',
      -0.0005: '0',
      0.0015: '0.002',
      -0.0015: '-0.001',
      1.0005: '1.001',
      -1.0005: '-1',
      0.5005: '0.5',
      123456.7895: '123456.79',
      -0.0001: '0',
    };
    table.forEach((value, expected) {
      expect(fmt(value), expected, reason: '$value');
    });
    expect(fmt(0.123456789, 6), '0.123457');
    expect(jsNum(0.000001), '0.000001');
    expect(jsNum(1e21), '1e+21');
    expect(jsNum(-0.0), '0');
  });

  test('ids hash like the engine', () {
    expect(
      hashString(jsonStringify([
        {
          'type': 'linear',
          'stops': [
            {'color': '#1d4ed8', 'offset': 0},
            {'color': '#7c3aed', 'offset': 100},
          ],
        },
        128,
      ])),
      'ptrjta',
    );
    expect(hashString('circle|52|52|24|24'), '3f39wf');
  });

  test('a typed design draws what the same design JSON draws', () {
    const typed = QrdxDesign(
      size: 200,
      margin: 2,
      level: 'H',
      bodyPattern: 'liquid',
      cornerEyePattern: 'rounded',
      cornerEyeDotPattern: 'dots',
      fgColor: QrdxLinearGradient([
        QrdxGradientStop('#1d4ed8', 0),
        QrdxGradientStop('#7c3aed', 100),
      ], angle: 45),
      eyeColors: {'topLeft': QrdxEyeColor(outer: QrdxColor('#dc2626'))},
      bgRadius: 0.1,
    );
    final json = {
      'size': 200,
      'margin': 2,
      'level': 'H',
      'bodyPattern': 'liquid',
      'cornerEyePattern': 'rounded',
      'cornerEyeDotPattern': 'dots',
      'fgColor': {
        'type': 'linear',
        'angle': 45,
        'stops': [
          {'color': '#1d4ed8', 'offset': 0},
          {'color': '#7c3aed', 'offset': 100},
        ],
      },
      'eyeColors': {
        'topLeft': {'outer': '#dc2626'},
      },
      'bgRadius': 0.1,
    };
    expect(QrdxCode('https://qrdx.dev', design: typed).svg,
        QrdxCode('https://qrdx.dev', design: json).svg);
  });

  test('defaults draw the corpus default case', () {
    final c = readCase('default-url');
    final input = c['input']! as Map<String, Object?>;
    final expected = c['expected']! as Map<String, Object?>;
    expect(QrdxCode(input['value']! as String).svg, expected['svg']);
  });

  test('withdrawn shape names draw as the shape they map to', () {
    expect(QrdxCode('x', design: {'bodyPattern': 'pebble'}).svg,
        QrdxCode('x', design: {'bodyPattern': 'rounded'}).svg);
    expect(QrdxCode('x', design: {'cornerEyePattern': 'stamp'}).svg,
        QrdxCode('x', design: {'cornerEyePattern': 'notch'}).svg);
  });

  test('styles above T1 throw UnsupportedLocallyException naming them', () {
    final designs = <Map<String, Object?>, String>{
      {
        'frame': {'style': 'banner-bottom', 'text': 'Scan me'},
      }: 'frame',
      {'finish': 'gloss'}: 'finish: gloss',
      {'cornerEyePattern': 'curly'}: 'cornerEyePattern: curly',
      {'cornerEyeDotPattern': 'star'}: 'cornerEyeDotPattern: star',
      {'shape': 'heart'}: 'shape: heart',
      {
        'fgColor': {
          'type': 'palette',
          'colors': ['#111', '#222'],
        },
      }: 'fgColor: palette paint',
      {
        'eyeColors': {
          'topRight': {
            'inner': {
              'type': 'angular',
              'stops': [
                {'color': '#000', 'offset': 0},
                {'color': '#fff', 'offset': 100},
              ],
            },
          },
        },
      }: 'eyeColors.topRight.inner: angular gradient',
    };
    designs.forEach((design, feature) {
      expect(
        () => QrdxCode('https://qrdx.dev', design: design),
        throwsA(isA<UnsupportedLocallyException>()
            .having((e) => e.features, 'features', [feature]).having(
                (e) => e.message, 'message', contains('QrdxClient.render'))),
      );
      expect(QrdxCode.unsupported(design), [feature]);
    });
    expect(
        QrdxCode.unsupported({'finish': 'flat', 'shape': 'square'}), isEmpty);
  });

  test('unknown props and values are errors', () {
    expect(() => QrdxCode('x', design: {'colour': '#000'}),
        throwsA(isA<ArgumentError>()));
    expect(() => QrdxCode('x', design: {'bodyPattern': 'triangle'}),
        throwsA(isA<ArgumentError>()));
    expect(() => QrdxCode('x', design: {'level': 'X'}),
        throwsA(isA<ArgumentError>()));
  });

  test('the drawing tree is the SVG', () {
    final code = QrdxCode('https://qrdx.dev', design: {'size': 300});
    expect(code.size, 300);
    expect(code.drawing.tag, 'svg');
    expect(code.drawing.toSvg(), code.svg);
    expect(code.drawing.descendants.where((n) => n.tag == 'g').length,
        greaterThanOrEqualTo(7));
    expect(code.matrix.length, code.symbol.version * 4 + 17);
  });

  test('half a surrogate pair is drawn as U+FFFD, like the engine', () {
    final cases = <String, String>{
      'hi \ud83d': 'hi \ufffd',
      '\ude00 hi': '\ufffd hi',
      '\ud83dx': '\ufffdx',
      '\ude00\ud83d': '\ufffd\ufffd',
      '\ud83d\u{1f600}\ude00': '\ufffd\u{1f600}\ufffd',
    };
    cases.forEach((value, drawn) {
      expect(QrdxCode(value).matrix, QrdxCode(drawn).matrix, reason: drawn);
    });
  });
}
