// Draws a QR code as SVG in pure Dart and writes it to qr.svg.
//
//   dart run example/qrdx_example.dart

import 'dart:io';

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
  File('qr.svg').writeAsStringSync(code.svg);
  stdout.writeln('Version ${code.symbol.version}, level ${code.symbol.level}, '
      '${code.matrix.length} modules across, ${code.svg.length} bytes of SVG');
}
