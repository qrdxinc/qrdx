// A design: the engine's camelCase design JSON (`sdks/conformance/
// design.schema.json`), as a map or as the typed `QrdxDesign`. This package
// draws parity tier T1 itself; a design that uses anything above it throws
// `UnsupportedLocallyException`, and `QrdxClient.render` draws it through
// the API instead.

/// Error correction levels, lowest first.
const List<String> errorLevels = ['L', 'M', 'Q', 'H'];

/// Every body pattern this package draws.
const List<String> bodyPatterns = [
  'circle',
  'circle-large',
  'square',
  'diamond',
  'circle-mixed',
  'pacman',
  'rounded',
  'small-square',
  'vertical-line',
  'horizontal-line',
  'liquid',
  'liquid-horizontal',
  'liquid-vertical',
  'classy',
  'classy-rounded',
  'leaf',
  'plus',
  'hexagon',
  'star',
  'heart',
  'random-dots',
  'mosaic',
  'octagon',
  'stitch',
  'pixel',
];

/// Every eye frame this package draws.
const List<String> eyePatterns = [
  'square',
  'rounded',
  'gear',
  'circle',
  'diya',
  'extra-rounded',
  'message',
  'pointy',
  'leaf',
  'drop',
  'octagon',
  'bevel',
  'squircle',
  'cushion',
  'shield',
  'petal',
  'leaf-reverse',
  'porthole',
  'notch',
  'plus',
  'bud',
  'bowl',
];

/// Every eye centre this package draws.
const List<String> eyeCenterPatterns = [
  'square',
  'rounded',
  'circle',
  'message',
  'message-reverse',
  'diya',
  'diya-reverse',
  'rounded-triangle',
  'leaf',
  'drop',
  'plus',
  'cross-rounded',
  'hexagon',
  'octagon',
  'flower',
  'heart',
  'squircle',
  'dots',
  'extra-rounded',
  'leaf-reverse',
  'drop-reverse',
  'cushion',
];

/// Retired shapes the API still draws (tier T3).
const List<String> retiredEyePatterns = ['curly'];

/// Retired eye centres the API still draws (tier T3).
const List<String> retiredEyeCenterPatterns = ['diamond', 'star', 'banner'];

/// Names withdrawn before release, drawn as the shape each maps to.
const Map<String, String> withdrawnBodyPatterns = {
  'x': 'plus',
  'pebble': 'rounded',
  'flower': 'circle',
  'beads': 'circle',
  'bubble': 'circle',
  'chain': 'circle',
  'petal': 'leaf',
  'drop': 'rounded',
  'squircle': 'rounded',
};

/// Eye frame names withdrawn before release.
const Map<String, String> withdrawnEyePatterns = {
  'pebble': 'squircle',
  'tag': 'rounded',
  'crest': 'shield',
  'doodle': 'squircle',
  'stamp': 'notch',
};

/// Eye centre names withdrawn before release.
const Map<String, String> withdrawnEyeCenterPatterns = {
  'bevel': 'square',
  'notch': 'square',
};

/// The design props this package knows (the schema's `properties`).
const List<String> designProps = [
  'size',
  'level',
  'bgColor',
  'fgColor',
  'eyeColor',
  'dotColor',
  'bodyPattern',
  'cornerEyePattern',
  'cornerEyeDotPattern',
  'margin',
  'imageSettings',
  'frame',
  'art',
  'eyeColors',
  'moduleScale',
  'autoLevel',
  'exactLevel',
  'shape',
  'eyeShapes',
  'eyeGradient',
  'bgRadius',
  'backdrop',
  'halo',
  'shadow',
  'finish',
];

const List<String> _eyePositions = ['topLeft', 'topRight', 'bottomLeft'];

/// Thrown when a design uses styles this package doesn't draw on the
/// device (tiers T2 and T3). `QrdxClient.render` draws them through the
/// API.
class UnsupportedLocallyException implements Exception {
  /// An exception naming the props (or prop values) that aren't drawn
  /// locally.
  UnsupportedLocallyException(this.features);

  /// What the design uses that isn't drawn locally, such as `frame` or
  /// `fgColor: palette paint`.
  final List<String> features;

  /// What went wrong and what to do instead.
  String get message =>
      'qrdx draws parity tier T1 on the device; this design also uses '
      '${features.join(', ')}. QrdxClient.render draws it through the QRdx '
      'API (GET /qr).';

  @override
  String toString() => 'UnsupportedLocallyException: $message';
}

/// A paint: a colour string, `{type: solid}`, or a linear or radial
/// gradient.
sealed class QrdxPaint {
  const QrdxPaint();

  /// The paint as design JSON.
  Object toJson();
}

/// A solid colour: hex (`#rgb`, `#rrggbb`, with alpha), `rgb()`/`rgba()`,
/// `transparent` or a CSS colour name.
class QrdxColor extends QrdxPaint {
  /// A colour.
  const QrdxColor(this.color);

  /// The CSS colour.
  final String color;

  @override
  Object toJson() => color;
}

/// A gradient stop: a colour at `offset` percent (0–100).
class QrdxGradientStop {
  /// A stop.
  const QrdxGradientStop(this.color, this.offset);

  /// The stop's colour.
  final String color;

  /// Where the stop sits, 0 to 100.
  final num offset;

  /// The stop as design JSON.
  Map<String, Object?> toJson() => {'color': color, 'offset': offset};
}

/// A linear gradient: `angle` 0 runs left to right, 90 top to bottom.
class QrdxLinearGradient extends QrdxPaint {
  /// A linear gradient.
  const QrdxLinearGradient(this.stops, {this.angle});

  /// Two or more stops.
  final List<QrdxGradientStop> stops;

  /// Degrees, clockwise from pointing right.
  final num? angle;

  @override
  Object toJson() => {
        'type': 'linear',
        if (angle != null) 'angle': angle,
        'stops': [for (final stop in stops) stop.toJson()],
      };
}

/// A radial gradient from the centre outward.
class QrdxRadialGradient extends QrdxPaint {
  /// A radial gradient.
  const QrdxRadialGradient(this.stops);

  /// Two or more stops.
  final List<QrdxGradientStop> stops;

  @override
  Object toJson() => {
        'type': 'radial',
        'stops': [for (final stop in stops) stop.toJson()],
      };
}

/// One eye's own colours: its frame (`outer`) and centre (`inner`).
class QrdxEyeColor {
  /// An eye's colours.
  const QrdxEyeColor({this.outer, this.inner});

  /// The eye frame's paint.
  final QrdxPaint? outer;

  /// The eye centre's paint.
  final QrdxPaint? inner;

  /// The override as design JSON.
  Map<String, Object?> toJson() => {
        if (outer != null) 'outer': outer!.toJson(),
        if (inner != null) 'inner': inner!.toJson(),
      };
}

/// One eye's own shapes: its frame (`outer`) and centre (`inner`).
class QrdxEyeShape {
  /// An eye's shapes.
  const QrdxEyeShape({this.outer, this.inner});

  /// An eye frame from [eyePatterns].
  final String? outer;

  /// An eye centre from [eyeCenterPatterns].
  final String? inner;

  /// The override as design JSON.
  Map<String, Object?> toJson() => {
        if (outer != null) 'outer': outer,
        if (inner != null) 'inner': inner,
      };
}

/// The centre logo.
class QrdxLogo {
  /// A logo: `src` is an image URL or a data URL; `width` and `height` are
  /// pixels at the code's `size`.
  const QrdxLogo({
    required this.src,
    required this.width,
    required this.height,
    this.excavate = false,
    this.x,
    this.y,
    this.padding,
    this.shape,
    this.plate,
  });

  /// Image URL or data URL.
  final String src;

  /// Width in pixels.
  final num width;

  /// Height in pixels.
  final num height;

  /// Clear the modules under the logo.
  final bool excavate;

  /// Left edge in pixels; centred when null.
  final num? x;

  /// Top edge in pixels; centred when null.
  final num? y;

  /// Extra cleared space around the logo, in pixels.
  final num? padding;

  /// `square`, `rounded` or `circle`.
  final String? shape;

  /// A colour drawn behind the logo.
  final String? plate;

  /// The logo as design JSON (`imageSettings`).
  Map<String, Object?> toJson() => {
        'src': src,
        'width': width,
        'height': height,
        'excavate': excavate,
        if (x != null) 'x': x,
        if (y != null) 'y': y,
        if (padding != null) 'padding': padding,
        if (shape != null) 'shape': shape,
        if (plate != null) 'plate': plate,
      };
}

/// A typed design. Every field is optional and takes the engine's default
/// when null (`sdks/conformance/manifest.json` lists them). `extra` holds
/// any other design prop as JSON, such as a frame for `QrdxClient.render`.
class QrdxDesign {
  /// A design.
  const QrdxDesign({
    this.size,
    this.level,
    this.margin,
    this.exactLevel,
    this.autoLevel,
    this.bgColor,
    this.fgColor,
    this.eyeColor,
    this.dotColor,
    this.eyeColors,
    this.eyeGradient,
    this.bodyPattern,
    this.cornerEyePattern,
    this.cornerEyeDotPattern,
    this.eyeShapes,
    this.moduleScale,
    this.logo,
    this.bgRadius,
    this.backdrop,
    this.extra = const {},
  });

  /// Width and height in pixels (128).
  final num? size;

  /// `L`, `M`, `Q` (the default) or `H`.
  final String? level;

  /// Quiet zone in modules (0).
  final num? margin;

  /// Encode at exactly `level` (no free raise).
  final bool? exactLevel;

  /// Raise the level to H when the logo covers more than 7% of the code.
  final bool? autoLevel;

  /// Background paint (`#FFFFFF`).
  final QrdxPaint? bgColor;

  /// Dots' paint (`#000000`).
  final QrdxPaint? fgColor;

  /// Eye frames' paint (the dots' colour).
  final QrdxPaint? eyeColor;

  /// Eye centres' paint (the dots' colour).
  final QrdxPaint? dotColor;

  /// Per-eye colours, by `topLeft`, `topRight` and `bottomLeft`.
  final Map<String, QrdxEyeColor>? eyeColors;

  /// `corner` (each eye's gradient spans the eye) or `code` (the whole
  /// code).
  final String? eyeGradient;

  /// A body pattern from [bodyPatterns] (`circle`).
  final String? bodyPattern;

  /// An eye frame from [eyePatterns] (`gear`).
  final String? cornerEyePattern;

  /// An eye centre from [eyeCenterPatterns] (`circle`).
  final String? cornerEyeDotPattern;

  /// Per-eye shapes, by `topLeft`, `topRight` and `bottomLeft`.
  final Map<String, QrdxEyeShape>? eyeShapes;

  /// Size of each module, 0.5 to 1 (each pattern has its own floor).
  final num? moduleScale;

  /// The centre logo (`imageSettings`).
  final QrdxLogo? logo;

  /// Rounded background corners, a share of the code's width (0 to 0.5).
  final num? bgRadius;

  /// Colour shown outside the rounded background.
  final String? backdrop;

  /// Other design props, as design JSON.
  final Map<String, Object?> extra;

  /// The design as the engine's design JSON.
  Map<String, Object?> toJson() => {
        if (size != null) 'size': size,
        if (level != null) 'level': level,
        if (margin != null) 'margin': margin,
        if (exactLevel != null) 'exactLevel': exactLevel,
        if (autoLevel != null) 'autoLevel': autoLevel,
        if (bgColor != null) 'bgColor': bgColor!.toJson(),
        if (fgColor != null) 'fgColor': fgColor!.toJson(),
        if (eyeColor != null) 'eyeColor': eyeColor!.toJson(),
        if (dotColor != null) 'dotColor': dotColor!.toJson(),
        if (eyeColors != null)
          'eyeColors': {
            for (final e in eyeColors!.entries) e.key: e.value.toJson(),
          },
        if (eyeGradient != null) 'eyeGradient': eyeGradient,
        if (bodyPattern != null) 'bodyPattern': bodyPattern,
        if (cornerEyePattern != null) 'cornerEyePattern': cornerEyePattern,
        if (cornerEyeDotPattern != null)
          'cornerEyeDotPattern': cornerEyeDotPattern,
        if (eyeShapes != null)
          'eyeShapes': {
            for (final e in eyeShapes!.entries) e.key: e.value.toJson(),
          },
        if (moduleScale != null) 'moduleScale': moduleScale,
        if (logo != null) 'imageSettings': logo!.toJson(),
        if (bgRadius != null) 'bgRadius': bgRadius,
        if (backdrop != null) 'backdrop': backdrop,
        ...extra,
      };
}

/// `design` (a map of design JSON, a [QrdxDesign] or null) as design JSON.
Map<String, Object?> designJson(Object? design) {
  if (design == null) {
    return const {};
  }
  if (design is QrdxDesign) {
    return design.toJson();
  }
  if (design is Map) {
    return design.map((key, value) => MapEntry('$key', value));
  }
  throw ArgumentError.value(
      design, 'design', 'a Map of design JSON or a QrdxDesign');
}

/// What a design uses above tier T1, in the order the props appear; empty
/// when this package draws all of it. Throws [ArgumentError] for a prop or
/// value the design schema doesn't have.
List<String> unsupportedFeatures(Map<String, Object?> design) {
  final out = <String>[];
  for (final entry in design.entries) {
    final key = entry.key;
    final value = entry.value;
    if (!designProps.contains(key)) {
      throw ArgumentError.value(key, 'design', 'unknown design prop');
    }
    if (value == null) {
      continue;
    }
    switch (key) {
      case 'frame':
      case 'halo':
      case 'shadow':
      case 'art':
        out.add(key);
      case 'finish':
        if (value != 'flat') {
          out.add('finish: $value');
        }
      case 'shape':
        if (value is String) {
          if (value != 'square') {
            if (value != 'circle' && value != 'heart') {
              throw ArgumentError.value(value, 'shape', 'unknown code shape');
            }
            out.add('shape: $value');
          }
        } else {
          out.add('shape: silhouette');
        }
      case 'bgColor':
      case 'fgColor':
      case 'eyeColor':
      case 'dotColor':
        final paint = _paintTier(value, key);
        if (paint != null) {
          out.add('$key: $paint');
        }
      case 'eyeColors':
        final eyes = _map(value, key);
        for (final position in eyes.keys) {
          if (!_eyePositions.contains(position)) {
            throw ArgumentError.value(position, key, 'unknown eye');
          }
          final eye = _map(eyes[position], '$key.$position');
          for (final part in eye.keys) {
            if (part != 'outer' && part != 'inner') {
              throw ArgumentError.value(part, '$key.$position', 'unknown part');
            }
            final paint = _paintTier(eye[part], '$key.$position.$part');
            if (paint != null) {
              out.add('$key.$position.$part: $paint');
            }
          }
        }
      case 'cornerEyePattern':
        if (retiredEyePatterns.contains(value)) {
          out.add('cornerEyePattern: $value');
        } else {
          _checkName(value, key, eyePatterns, withdrawnEyePatterns);
        }
      case 'cornerEyeDotPattern':
        if (retiredEyeCenterPatterns.contains(value)) {
          out.add('cornerEyeDotPattern: $value');
        } else {
          _checkName(value, key, eyeCenterPatterns, withdrawnEyeCenterPatterns);
        }
      case 'bodyPattern':
        _checkName(value, key, bodyPatterns, withdrawnBodyPatterns);
      case 'eyeShapes':
        final eyes = _map(value, key);
        for (final position in eyes.keys) {
          if (!_eyePositions.contains(position)) {
            throw ArgumentError.value(position, key, 'unknown eye');
          }
          final eye = _map(eyes[position], '$key.$position');
          final outer = eye['outer'];
          final inner = eye['inner'];
          if (outer != null) {
            if (retiredEyePatterns.contains(outer)) {
              out.add('$key.$position.outer: $outer');
            } else {
              _checkName(outer, '$key.$position.outer', eyePatterns,
                  withdrawnEyePatterns);
            }
          }
          if (inner != null) {
            if (retiredEyeCenterPatterns.contains(inner)) {
              out.add('$key.$position.inner: $inner');
            } else {
              _checkName(inner, '$key.$position.inner', eyeCenterPatterns,
                  withdrawnEyeCenterPatterns);
            }
          }
        }
      case 'level':
        if (!errorLevels.contains(value)) {
          throw ArgumentError.value(value, key, 'one of L, M, Q, H');
        }
      case 'eyeGradient':
        if (value != 'corner' && value != 'code') {
          throw ArgumentError.value(value, key, 'corner or code');
        }
      case 'size':
      case 'margin':
      case 'moduleScale':
      case 'bgRadius':
        if (value is! num || !value.isFinite) {
          throw ArgumentError.value(value, key, 'a number');
        }
      case 'autoLevel':
      case 'exactLevel':
        if (value is! bool) {
          throw ArgumentError.value(value, key, 'true or false');
        }
      case 'backdrop':
        if (value is! String) {
          throw ArgumentError.value(value, key, 'a colour string');
        }
      case 'imageSettings':
        final logo = _map(value, key);
        if (logo['src'] is! String) {
          throw ArgumentError.value(logo['src'], '$key.src', 'a string');
        }
        final shape = logo['shape'];
        if (shape != null &&
            shape != 'square' &&
            shape != 'rounded' &&
            shape != 'circle') {
          throw ArgumentError.value(shape, '$key.shape', 'unknown logo shape');
        }
    }
  }
  return out;
}

Map<String, Object?> _map(Object? value, String name) {
  if (value is Map) {
    return value.map((key, v) => MapEntry('$key', v));
  }
  throw ArgumentError.value(value, name, 'an object');
}

void _checkName(Object? value, String name, List<String> names,
    Map<String, String> withdrawn) {
  if (value is! String ||
      !(names.contains(value) || withdrawn.containsKey(value))) {
    throw ArgumentError.value(value, name, 'unknown shape name');
  }
}

/// The paint's tier label when it's above T1 (`palette paint`…), else null.
String? _paintTier(Object? paint, String name) {
  if (paint == null || paint is String) {
    return null;
  }
  if (paint is! Map) {
    throw ArgumentError.value(paint, name, 'a colour string or paint object');
  }
  final type = paint['type'];
  switch (type) {
    case 'solid':
    case 'linear':
    case 'radial':
      return null;
    case 'angular':
      return 'angular gradient';
    case 'image':
      return 'image fill';
    case 'palette':
      return 'palette paint';
    default:
      throw ArgumentError.value(type, '$name.type', 'unknown paint type');
  }
}
