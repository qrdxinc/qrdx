// CSS colours as the engine reads them (utils/parse-color.ts and
// utils/paint.ts): hex, rgb()/rgba(), `transparent` and the 148 names.

import '../js.dart';

/// A colour with straight alpha: channels 0–255, alpha 0–1.
class RgbaColor {
  /// A colour from its channels.
  const RgbaColor(this.r, this.g, this.b, this.a);

  /// Red, 0–255.
  final double r;

  /// Green, 0–255.
  final double g;

  /// Blue, 0–255.
  final double b;

  /// Alpha, 0 (transparent) to 1 (opaque).
  final double a;
}

/// Parses `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()`/`rgba()`,
/// `transparent` and the CSS colour names; null for anything else.
RgbaColor? parseColor(String? input) {
  if (input == null || input.isEmpty) {
    return null;
  }
  final value = input.trim().toLowerCase();
  if (value == 'transparent') {
    return const RgbaColor(0, 0, 0, 0);
  }
  final named = _namedColors[value];
  if (named != null) {
    return RgbaColor(
      int.parse(named.substring(0, 2), radix: 16).toDouble(),
      int.parse(named.substring(2, 4), radix: 16).toDouble(),
      int.parse(named.substring(4, 6), radix: 16).toDouble(),
      1,
    );
  }
  if (value.startsWith('#')) {
    var hex = value.substring(1);
    if (hex.length == 3 || hex.length == 4) {
      hex = hex.split('').map((c) => '$c$c').join();
    }
    if (!_hexPattern.hasMatch(hex)) {
      return null;
    }
    return RgbaColor(
      int.parse(hex.substring(0, 2), radix: 16).toDouble(),
      int.parse(hex.substring(2, 4), radix: 16).toDouble(),
      int.parse(hex.substring(4, 6), radix: 16).toDouble(),
      hex.length == 8 ? int.parse(hex.substring(6, 8), radix: 16) / 255 : 1,
    );
  }
  final fn = _rgbPattern.firstMatch(value);
  if (fn != null) {
    final body = fn.group(1)!;
    final slash = body.split('/');
    final channels = slash[0];
    final alpha = slash.length > 1 ? slash[1] : null;
    final parts =
        channels.split(RegExp(r'[\s,]+')).where((p) => p.isNotEmpty).toList();
    if (parts.length != (alpha == null && parts.length == 4 ? 4 : 3)) {
      return null;
    }
    final alphaPart = alpha ?? (parts.length > 3 ? parts[3] : null);
    final r = _parseChannel(parts[0], 255);
    final g = _parseChannel(parts[1], 255);
    final b = _parseChannel(parts[2], 255);
    final a = alphaPart == null ? 1.0 : _parseChannel(alphaPart, 1);
    if (r.isNaN || g.isNaN || b.isNaN || a.isNaN) {
      return null;
    }
    double clamp(double channel, double max) =>
        channel < 0 ? 0 : (channel > max ? max : channel);
    return RgbaColor(clamp(r, 255), clamp(g, 255), clamp(b, 255), clamp(a, 1));
  }
  return null;
}

double _parseChannel(String value, double max) {
  final trimmed = value.trim();
  final number = jsParseFloat(trimmed);
  if (number.isNaN) {
    return double.nan;
  }
  return trimmed.endsWith('%') ? (number / 100) * max : number;
}

String _hex2(double value) {
  final clamped = value < 0 ? 0.0 : (value > 255 ? 255.0 : value);
  return jsRound(clamped).toInt().toRadixString(16).padLeft(2, '0');
}

/// `#rrggbb` for a colour (alpha dropped).
String toHex6(RgbaColor color) =>
    '#${_hex2(color.r)}${_hex2(color.g)}${_hex2(color.b)}';

/// A colour split into an opaque colour and an opacity, as the engine
/// writes see-through colours (`fill` plus `fill-opacity`).
class SplitColor {
  /// A colour and its opacity, if any.
  const SplitColor(this.color, [this.opacity]);

  /// The colour as written in the SVG.
  final String color;

  /// The opacity, rounded to 3 decimals; null for an opaque colour.
  final double? opacity;
}

/// The engine's `splitAlpha`: colours without alpha, fully transparent ones
/// and colours that don't parse come back unchanged.
SplitColor splitAlpha(String color) {
  final parsed = parseColor(color);
  if (parsed == null || parsed.a >= 1 || parsed.a <= 0) {
    return SplitColor(color);
  }
  return SplitColor(toHex6(parsed), roundTo(parsed.a, 3));
}

final RegExp _hexPattern = RegExp(r'^[0-9a-f]{6}([0-9a-f]{2})?$');
final RegExp _rgbPattern = RegExp(r'^rgba?\(([^)]*)\)$');

const Map<String, String> _namedColors = {
  'aliceblue': 'f0f8ff',
  'antiquewhite': 'faebd7',
  'aqua': '00ffff',
  'aquamarine': '7fffd4',
  'azure': 'f0ffff',
  'beige': 'f5f5dc',
  'bisque': 'ffe4c4',
  'black': '000000',
  'blanchedalmond': 'ffebcd',
  'blue': '0000ff',
  'blueviolet': '8a2be2',
  'brown': 'a52a2a',
  'burlywood': 'deb887',
  'cadetblue': '5f9ea0',
  'chartreuse': '7fff00',
  'chocolate': 'd2691e',
  'coral': 'ff7f50',
  'cornflowerblue': '6495ed',
  'cornsilk': 'fff8dc',
  'crimson': 'dc143c',
  'cyan': '00ffff',
  'darkblue': '00008b',
  'darkcyan': '008b8b',
  'darkgoldenrod': 'b8860b',
  'darkgray': 'a9a9a9',
  'darkgreen': '006400',
  'darkgrey': 'a9a9a9',
  'darkkhaki': 'bdb76b',
  'darkmagenta': '8b008b',
  'darkolivegreen': '556b2f',
  'darkorange': 'ff8c00',
  'darkorchid': '9932cc',
  'darkred': '8b0000',
  'darksalmon': 'e9967a',
  'darkseagreen': '8fbc8f',
  'darkslateblue': '483d8b',
  'darkslategray': '2f4f4f',
  'darkslategrey': '2f4f4f',
  'darkturquoise': '00ced1',
  'darkviolet': '9400d3',
  'deeppink': 'ff1493',
  'deepskyblue': '00bfff',
  'dimgray': '696969',
  'dimgrey': '696969',
  'dodgerblue': '1e90ff',
  'firebrick': 'b22222',
  'floralwhite': 'fffaf0',
  'forestgreen': '228b22',
  'fuchsia': 'ff00ff',
  'gainsboro': 'dcdcdc',
  'ghostwhite': 'f8f8ff',
  'gold': 'ffd700',
  'goldenrod': 'daa520',
  'gray': '808080',
  'green': '008000',
  'greenyellow': 'adff2f',
  'grey': '808080',
  'honeydew': 'f0fff0',
  'hotpink': 'ff69b4',
  'indianred': 'cd5c5c',
  'indigo': '4b0082',
  'ivory': 'fffff0',
  'khaki': 'f0e68c',
  'lavender': 'e6e6fa',
  'lavenderblush': 'fff0f5',
  'lawngreen': '7cfc00',
  'lemonchiffon': 'fffacd',
  'lightblue': 'add8e6',
  'lightcoral': 'f08080',
  'lightcyan': 'e0ffff',
  'lightgoldenrodyellow': 'fafad2',
  'lightgray': 'd3d3d3',
  'lightgreen': '90ee90',
  'lightgrey': 'd3d3d3',
  'lightpink': 'ffb6c1',
  'lightsalmon': 'ffa07a',
  'lightseagreen': '20b2aa',
  'lightskyblue': '87cefa',
  'lightslategray': '778899',
  'lightslategrey': '778899',
  'lightsteelblue': 'b0c4de',
  'lightyellow': 'ffffe0',
  'lime': '00ff00',
  'limegreen': '32cd32',
  'linen': 'faf0e6',
  'magenta': 'ff00ff',
  'maroon': '800000',
  'mediumaquamarine': '66cdaa',
  'mediumblue': '0000cd',
  'mediumorchid': 'ba55d3',
  'mediumpurple': '9370db',
  'mediumseagreen': '3cb371',
  'mediumslateblue': '7b68ee',
  'mediumspringgreen': '00fa9a',
  'mediumturquoise': '48d1cc',
  'mediumvioletred': 'c71585',
  'midnightblue': '191970',
  'mintcream': 'f5fffa',
  'mistyrose': 'ffe4e1',
  'moccasin': 'ffe4b5',
  'navajowhite': 'ffdead',
  'navy': '000080',
  'oldlace': 'fdf5e6',
  'olive': '808000',
  'olivedrab': '6b8e23',
  'orange': 'ffa500',
  'orangered': 'ff4500',
  'orchid': 'da70d6',
  'palegoldenrod': 'eee8aa',
  'palegreen': '98fb98',
  'paleturquoise': 'afeeee',
  'palevioletred': 'db7093',
  'papayawhip': 'ffefd5',
  'peachpuff': 'ffdab9',
  'peru': 'cd853f',
  'pink': 'ffc0cb',
  'plum': 'dda0dd',
  'powderblue': 'b0e0e6',
  'purple': '800080',
  'rebeccapurple': '663399',
  'red': 'ff0000',
  'rosybrown': 'bc8f8f',
  'royalblue': '4169e1',
  'saddlebrown': '8b4513',
  'salmon': 'fa8072',
  'sandybrown': 'f4a460',
  'seagreen': '2e8b57',
  'seashell': 'fff5ee',
  'sienna': 'a0522d',
  'silver': 'c0c0c0',
  'skyblue': '87ceeb',
  'slateblue': '6a5acd',
  'slategray': '708090',
  'slategrey': '708090',
  'snow': 'fffafa',
  'springgreen': '00ff7f',
  'steelblue': '4682b4',
  'tan': 'd2b48c',
  'teal': '008080',
  'thistle': 'd8bfd8',
  'tomato': 'ff6347',
  'turquoise': '40e0d0',
  'violet': 'ee82ee',
  'wheat': 'f5deb3',
  'white': 'ffffff',
  'whitesmoke': 'f5f5f5',
  'yellow': 'ffff00',
  'yellowgreen': '9acd32',
};
