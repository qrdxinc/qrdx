// parsePathData reads every path the corpus's T1 SVGs use.

import 'package:qrdx/drawing.dart';
import 'package:qrdx/qrdx.dart';
import 'package:test/test.dart';

import 'support/corpus.dart';

void main() {
  test('relative commands, flags and repeated pairs become absolute', () {
    final commands = parsePathData(
        'M 10 10h 5v 5H 10zM1,2 3,4a 2 2, 0, 0, 1, 2 2c1 1 2 2 3 3');
    expect(commands.map((c) => c.runtimeType.toString()), [
      'MoveTo', 'LineTo', 'LineTo', 'LineTo', 'ClosePath', //
      'MoveTo', 'LineTo', 'ArcTo', 'CubicTo',
    ]);
    final arc = commands[7] as ArcTo;
    expect([arc.rx, arc.ry, arc.rotation, arc.x, arc.y], [2, 2, 0, 5, 6]);
    expect(arc.largeArc, isFalse);
    expect(arc.sweep, isTrue);
    final cubic = commands[8] as CubicTo;
    expect([cubic.x1, cubic.y1, cubic.x, cubic.y], [6, 7, 8, 9]);
  });

  test('every path in the T1 corpus parses', () {
    final manifest = readManifest();
    var paths = 0;
    for (final entry
        in (manifest['cases']! as List).cast<Map<String, Object?>>()) {
      if (entry['tier'] != 'T1') {
        continue;
      }
      final input =
          readCase(entry['id']! as String)['input']! as Map<String, Object?>;
      final code = QrdxCode(input['value']! as String,
          design: input['design']! as Map<String, Object?>);
      for (final node in code.drawing.descendants) {
        final d = node['d'];
        if (d != null) {
          expect(parsePathData(d), isNotEmpty);
          paths++;
        }
      }
    }
    expect(paths, greaterThan(1000));
  });
}
