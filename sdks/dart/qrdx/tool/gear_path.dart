// Writes lib/src/draw/gear_path.dart from the engine's gear eye
// (generateCornerGearPattern in packages/qrdx/src/corner-eye.ts). Run from
// sdks/dart/qrdx after the engine's gear changes:
//
//   dart run tool/gear_path.dart

import 'dart:io';

void main() {
  final source =
      File('../../../packages/qrdx/src/corner-eye.ts').readAsStringSync();
  final start = source.indexOf('function generateCornerGearPattern');
  final open = source.indexOf('compact`', start) + 'compact`'.length;
  final close = source.indexOf('`;', open);
  final template = source.substring(open, close).replaceAllMapped(
        RegExp(r'\$\{(transformCoord|transformY)\(([-\d._e]+)\)\}'),
        (m) =>
            '{${m[1] == 'transformCoord' ? 'x' : 'y'}${m[2]!.replaceAll('_', '')}}',
      );
  if (template.contains(r'$')) {
    stderr.writeln('Unexpected interpolation left in the gear template');
    exit(1);
  }
  final lines = <String>[];
  for (var i = 0; i < template.length; i += 68) {
    final end = i + 68 < template.length ? i + 68 : template.length;
    lines.add("    '${template.substring(i, end)}'");
  }
  File('lib/src/draw/gear_path.dart').writeAsStringSync('''
// Generated from generateCornerGearPattern in packages/qrdx/src/corner-eye.ts
// by tool/gear_path.dart: the gear eye drawn in a 74.7-unit box. Each
// {x…} and {y…} is a coordinate in that box.

/// The gear eye's path data, with its coordinates as placeholders.
const String gearTemplate =
${lines.join('\n')};
''');
}
