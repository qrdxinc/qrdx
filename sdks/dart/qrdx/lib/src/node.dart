// The geometry layer: what the engine draws, as a tree of SVG elements with
// their attributes in the engine's order. `toSvg` writes it as the engine's
// markup; qrdx_flutter's painter draws the same tree, so the SVG and the
// widget can't drift apart.

/// One element of a drawing: `svg`, `defs`, `g`, `rect`, `circle`, `path`,
/// `image`, `clipPath`, `linearGradient`, `radialGradient` or `stop`.
class QrdxNode {
  /// An element with `attributes` in the order they're written.
  QrdxNode(this.tag,
      [Map<String, String>? attributes, List<QrdxNode>? children])
      : attributes = attributes ?? <String, String>{},
        children = children ?? <QrdxNode>[];

  /// The element's name.
  final String tag;

  /// Attribute values as written in the SVG, in the order they're written.
  final Map<String, String> attributes;

  /// Child elements, in drawing order.
  final List<QrdxNode> children;

  /// The attribute `name`, or null.
  String? operator [](String name) => attributes[name];

  /// The attribute `name` as a number, or `fallback` when it's missing.
  double number(String name, [double fallback = 0]) {
    final value = attributes[name];
    return value == null ? fallback : double.parse(value);
  }

  /// Every element in this tree, depth first, this one first.
  Iterable<QrdxNode> get descendants sync* {
    yield this;
    for (final child in children) {
      yield* child.descendants;
    }
  }

  /// This element as SVG markup, the way the engine writes it.
  String toSvg() {
    final out = StringBuffer();
    _write(this, out);
    return out.toString();
  }

  @override
  String toString() => toSvg();
}

void _write(QrdxNode node, StringBuffer out) {
  out
    ..write('<')
    ..write(node.tag);
  node.attributes.forEach((name, value) {
    out
      ..write(' ')
      ..write(name)
      ..write('="')
      ..write(escapeSvgText(value))
      ..write('"');
  });
  out.write('>');
  for (final child in node.children) {
    _write(child, out);
  }
  out
    ..write('</')
    ..write(node.tag)
    ..write('>');
}

/// Escapes `"&'<>` the way the engine (and React) does: `'` as `&#x27;`.
String escapeSvgText(String value) {
  if (!_escaped.hasMatch(value)) {
    return value;
  }
  final out = StringBuffer();
  for (final unit in value.codeUnits) {
    switch (unit) {
      case 0x22:
        out.write('&quot;');
      case 0x26:
        out.write('&amp;');
      case 0x27:
        out.write('&#x27;');
      case 0x3c:
        out.write('&lt;');
      case 0x3e:
        out.write('&gt;');
      default:
        out.writeCharCode(unit);
    }
  }
  return out.toString();
}

final RegExp _escaped = RegExp('["&\'<>]');
