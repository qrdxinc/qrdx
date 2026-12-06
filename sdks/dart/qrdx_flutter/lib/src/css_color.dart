// Colours as an SVG renderer reads them. The engine writes a colour it
// can't parse (such as `hsl(220 80% 40%)`) into the SVG unchanged, and SVG
// renderers still draw it, so the painter reads hsl() and hsla() too.

import 'dart:math' as math;

import 'package:qrdx/drawing.dart';

/// `value` as a colour: whatever package:qrdx's parseColor reads, plus
/// `hsl()` and `hsla()` in both the comma and the space syntax. Null for
/// anything else.
RgbaColor? parseCssColor(String value) =>
    parseColor(value) ?? _parseHsl(value.trim().toLowerCase());

final RegExp _hsl = RegExp(r'^hsla?\(([^)]*)\)$');

RgbaColor? _parseHsl(String value) {
  final m = _hsl.firstMatch(value);
  if (m == null) {
    return null;
  }
  final slash = m[1]!.split('/');
  final parts =
      slash[0].split(RegExp(r'[\s,]+')).where((p) => p.isNotEmpty).toList();
  if (parts.length < 3 ||
      parts.length > 4 ||
      (slash.length > 1 && parts.length == 4)) {
    return null;
  }
  final hue = _hue(parts[0]);
  final s = _percent(parts[1]);
  final l = _percent(parts[2]);
  final alphaText = slash.length > 1
      ? slash[1].trim()
      : (parts.length == 4 ? parts[3] : null);
  final a = alphaText == null ? 1.0 : _alpha(alphaText);
  if (hue == null || s == null || l == null || a == null) {
    return null;
  }
  final sat = s.clamp(0.0, 1.0);
  final light = l.clamp(0.0, 1.0);
  final h = ((hue % 360) + 360) % 360 / 360;
  double channel(double n) {
    final k = (n + h * 12) % 12;
    final amount = sat * math.min(light, 1 - light);
    return light - amount * math.max(-1, math.min(math.min(k - 3, 9 - k), 1));
  }

  return RgbaColor(
      channel(0) * 255, channel(8) * 255, channel(4) * 255, a.clamp(0.0, 1.0));
}

double? _hue(String text) {
  final m = RegExp(r'^([+-]?(?:\d+\.?\d*|\.\d+))(deg|grad|rad|turn)?$')
      .firstMatch(text);
  if (m == null) {
    return null;
  }
  final v = double.parse(m[1]!);
  switch (m[2]) {
    case 'grad':
      return v * 0.9;
    case 'rad':
      return v * 180 / math.pi;
    case 'turn':
      return v * 360;
    default:
      return v;
  }
}

double? _percent(String text) {
  final m = RegExp(r'^([+-]?(?:\d+\.?\d*|\.\d+))%?$').firstMatch(text);
  return m == null ? null : double.parse(m[1]!) / 100;
}

double? _alpha(String text) {
  final m = RegExp(r'^([+-]?(?:\d+\.?\d*|\.\d+))(%?)$').firstMatch(text);
  if (m == null) {
    return null;
  }
  final v = double.parse(m[1]!);
  return m[2] == '%' ? v / 100 : v;
}
