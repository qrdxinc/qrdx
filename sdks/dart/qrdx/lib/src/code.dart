// A QR code drawn on the device: the symbol, the drawing's tree and its
// SVG, at parity tier T1.

import 'design.dart';
import 'node.dart';
import 'render.dart';

/// A QR code for `value` in a design, drawn in pure Dart.
///
/// ```dart
/// final code = QrdxCode('https://qrdx.dev', design: {'bodyPattern': 'rounded'});
/// print(code.svg);
/// ```
class QrdxCode {
  QrdxCode._(this.value, this.design, this._result);

  /// Draws `value` with `design`: a map of the engine's design JSON, a
  /// [QrdxDesign] or null for the defaults.
  ///
  /// Throws [UnsupportedLocallyException] when the design uses styles this
  /// package doesn't draw (frames, palettes, finishes and the other tiers
  /// above T1), and [ArgumentError] for props or values the design schema
  /// doesn't have.
  factory QrdxCode(String value, {Object? design}) {
    final json = designJson(design);
    final unsupported = unsupportedFeatures(json);
    if (unsupported.isNotEmpty) {
      throw UnsupportedLocallyException(unsupported);
    }
    return QrdxCode._(value, json, renderTree(value, json));
  }

  /// The encoded text.
  final String value;

  /// The design as design JSON.
  final Map<String, Object?> design;

  final RenderResult _result;

  /// The symbol drawn: version, level, mask and modules.
  QrdxSymbol get symbol => _result.symbol;

  /// The symbol's modules, row by row (true for dark), without the margin.
  List<List<bool>> get matrix => _result.symbol.modules;

  /// The drawing as a tree of SVG elements (the `<svg>` element).
  QrdxNode get drawing => _result.root;

  /// Width and height of the drawing in pixels.
  double get size => _result.root.number('width');

  /// The drawing as SVG markup, byte for byte what the engine writes.
  String get svg => _result.root.toSvg();

  /// What `design` uses that this package doesn't draw locally; empty when
  /// [QrdxCode] can draw it.
  static List<String> unsupported(Object? design) =>
      unsupportedFeatures(designJson(design));
}
