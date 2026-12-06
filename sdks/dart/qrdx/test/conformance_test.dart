// Runs the conformance corpus (sdks/conformance): every T1 case must match
// the engine's symbol exactly and its SVG exactly or after normalisation.
// T2 cases are skipped: this package refuses them and QrdxClient.render
// draws them through the API.

import 'package:qrdx/qrdx.dart';
import 'package:test/test.dart';

import 'support/corpus.dart';

void main() {
  final manifest = readManifest();
  final cases = (manifest['cases']! as List).cast<Map<String, Object?>>();
  final counts = <String, int>{'exact': 0, 'normalised': 0, 'matrix-only': 0};

  group('T1', () {
    for (final entry in cases.where((c) => c['tier'] == 'T1')) {
      final id = entry['id']! as String;
      test(id, () {
        final c = readCase(id);
        final input = c['input']! as Map<String, Object?>;
        final expected = c['expected']! as Map<String, Object?>;
        final code = QrdxCode(input['value']! as String,
            design: input['design']! as Map<String, Object?>);
        expect(code.symbol.version, expected['version'], reason: 'version');
        expect(code.symbol.level, expected['level'], reason: 'level');
        expect(code.symbol.mask, expected['mask'], reason: 'mask');
        expect(code.symbol.size, expected['moduleCount'], reason: 'size');
        expect(code.symbol.rows, expected['matrix'], reason: 'matrix');
        final svg = expected['svg'] as String?;
        if (svg == null) {
          counts['matrix-only'] = counts['matrix-only']! + 1;
          return;
        }
        final ours = code.svg;
        if (ours == svg) {
          counts['exact'] = counts['exact']! + 1;
          return;
        }
        expect(normalizeSvg(ours), normalizeSvg(svg),
            reason: 'SVG differs from the engine even after normalisation');
        counts['normalised'] = counts['normalised']! + 1;
      });
    }
  });

  group('T2', () {
    for (final entry in cases.where((c) => c['tier'] == 'T2')) {
      final id = entry['id']! as String;
      test(id, () {}, skip: 'T2: drawn through the API, not locally');
    }

    test('every T2 design is refused with UnsupportedLocallyException', () {
      for (final entry in cases.where((c) => c['tier'] == 'T2')) {
        final input =
            readCase(entry['id']! as String)['input']! as Map<String, Object?>;
        expect(
          () => QrdxCode(input['value']! as String,
              design: input['design']! as Map<String, Object?>),
          throwsA(isA<UnsupportedLocallyException>()),
          reason: entry['id'] as String,
        );
      }
    });
  });

  tearDownAll(() {
    // ignore: avoid_print
    print('Conformance (T1): ${counts['exact']} exact, '
        '${counts['normalised']} after normalisation, '
        '${counts['matrix-only']} matrix-only');
  });
}
