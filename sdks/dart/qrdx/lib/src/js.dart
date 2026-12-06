// JavaScript's number formatting, rounding and hashing, as the engine
// (packages/qrdx) uses them, so the SVG this package writes matches the
// engine's byte for byte. `sdks/conformance/README.md` explains each rule.

/// Decimals kept for coordinates, radii and lengths (`COORD_DECIMALS`).
const int coordDecimals = 3;

/// Decimals kept for scale factors (`SCALE_DECIMALS`).
const int scaleDecimals = 6;

/// JavaScript's `String(number)`: the shortest decimal that reads back as
/// the same double, with no `.0` on whole numbers and `0` for `-0`.
String jsNum(num value) {
  if (value is int) {
    return value.toString();
  }
  final v = value.toDouble();
  if (v.isNaN) {
    return 'NaN';
  }
  if (v.isInfinite) {
    return v > 0 ? 'Infinity' : '-Infinity';
  }
  if (v == 0) {
    return '0';
  }
  final s = v.toString();
  // Dart writes 100.0 and 1e+21 where JavaScript writes 100 and 1e+21.
  return s.endsWith('.0') ? s.substring(0, s.length - 2) : s;
}

/// JavaScript's `Math.round`: half toward positive infinity.
double jsRound(double x) {
  if (x.isNaN || x.isInfinite) {
    return x;
  }
  final r = x.floorToDouble();
  return x - r >= 0.5 ? r + 1 : r;
}

double _scaleFor(int decimals) {
  switch (decimals) {
    case 3:
      return 1000.0;
    case 4:
      return 10000.0;
    case 6:
      return 1000000.0;
    default:
      var scale = 1.0;
      for (var i = 0; i < decimals; i++) {
        scale *= 10;
      }
      return scale;
  }
}

/// The engine's `roundTo`: `value` rounded to `decimals` places, half up,
/// never `-0`.
double roundTo(num value, [int decimals = coordDecimals]) {
  final scale = _scaleFor(decimals);
  return jsRound(value.toDouble() * scale) / scale + 0.0;
}

/// The engine's `fmt`: `value` rounded to `decimals` places and written the
/// way JavaScript writes it (`fmt(12.345678)` is `12.346`, `fmt(4)` is `4`).
String fmt(num value, [int decimals = coordDecimals]) =>
    jsNum(roundTo(value, decimals));

/// JavaScript's `Math.imul`, as an unsigned 32-bit result. Split into
/// 16-bit halves so it stays exact when compiled to JavaScript.
int imul32(int a, int b) {
  final aHi = (a >> 16) & 0xffff;
  final aLo = a & 0xffff;
  final bHi = (b >> 16) & 0xffff;
  final bLo = b & 0xffff;
  final cross = ((aHi * bLo + aLo * bHi) & 0xffff) << 16;
  return (aLo * bLo + cross) & 0xffffffff;
}

int _u32(int value) => value & 0xffffffff;

/// The engine's `hashString`: 32-bit FNV-1a over UTF-16 code units, in
/// base 36.
String hashString(String value) {
  var h = 0x811c9dc5;
  for (final unit in value.codeUnits) {
    h ^= unit;
    h = imul32(h, 0x01000193);
  }
  return _u32(h).toRadixString(36);
}

/// The engine's `hash2`: a deterministic number in [0, 1) for a module
/// position, for the "random" body patterns.
double hash2(int x, int y, [int salt = 0]) {
  var h = imul32(_u32(x + 0x9e3779b9), 0x85ebca6b) ^
      imul32(_u32(y + salt), 0xc2b2ae35);
  h = imul32(h ^ (h >> 15), 0x2c1b3c6d);
  h = imul32(h ^ (h >> 12), 0x297a2d39);
  h ^= h >> 15;
  return _u32(h) / 4294967296;
}

/// JavaScript's `JSON.stringify` for JSON values (maps keep their key
/// order), used to hash gradient ids the way the engine does.
String jsonStringify(Object? value) {
  final out = StringBuffer();
  _stringify(value, out);
  return out.toString();
}

void _stringify(Object? value, StringBuffer out) {
  if (value == null) {
    out.write('null');
  } else if (value is bool) {
    out.write(value ? 'true' : 'false');
  } else if (value is num) {
    out.write(value.isFinite ? jsNum(value) : 'null');
  } else if (value is String) {
    _quote(value, out);
  } else if (value is List) {
    out.write('[');
    for (var i = 0; i < value.length; i++) {
      if (i > 0) {
        out.write(',');
      }
      _stringify(value[i], out);
    }
    out.write(']');
  } else if (value is Map) {
    out.write('{');
    var first = true;
    for (final entry in value.entries) {
      if (!first) {
        out.write(',');
      }
      first = false;
      _quote('${entry.key}', out);
      out.write(':');
      _stringify(entry.value, out);
    }
    out.write('}');
  } else {
    throw ArgumentError.value(value, 'value', 'not a JSON value');
  }
}

void _quote(String s, StringBuffer out) {
  out.write('"');
  final units = s.codeUnits;
  for (var i = 0; i < units.length; i++) {
    final c = units[i];
    switch (c) {
      case 0x22:
        out.write(r'\"');
      case 0x5c:
        out.write(r'\\');
      case 0x08:
        out.write(r'\b');
      case 0x0c:
        out.write(r'\f');
      case 0x0a:
        out.write(r'\n');
      case 0x0d:
        out.write(r'\r');
      case 0x09:
        out.write(r'\t');
      default:
        if (c < 0x20) {
          out.write('\\u${c.toRadixString(16).padLeft(4, '0')}');
        } else if (c >= 0xd800 && c <= 0xdfff) {
          // Well-formed JSON.stringify: a lone surrogate is escaped
          final isHigh = c <= 0xdbff;
          final next = i + 1 < units.length ? units[i + 1] : 0;
          if (isHigh && next >= 0xdc00 && next <= 0xdfff) {
            out.writeCharCode(c);
            out.writeCharCode(next);
            i++;
          } else {
            out.write('\\u${c.toRadixString(16)}');
          }
        } else {
          out.writeCharCode(c);
        }
    }
  }
  out.write('"');
}

/// JavaScript's `Number.parseFloat`: the longest number at the start of
/// `s` (after leading whitespace), or NaN.
double jsParseFloat(String s) {
  final match = _floatPrefix.firstMatch(s.trimLeft());
  if (match == null) {
    return double.nan;
  }
  final text = match.group(0)!;
  if (text.endsWith('Infinity')) {
    return text.startsWith('-') ? double.negativeInfinity : double.infinity;
  }
  // Dart doesn't read "5." or "5.e3"; JavaScript reads them as 5 and 5000
  return double.parse(text.replaceFirst(RegExp(r'\.(?=[eE]|$)'), '.0'));
}

final RegExp _floatPrefix = RegExp(
  r'^[+-]?(Infinity|(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?)',
);
