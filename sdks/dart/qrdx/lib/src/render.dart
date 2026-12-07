// The engine's createQRCodeTree (utils.tsx) for parity tier T1: the symbol,
// the logo held to its error correction budget (logo-budget.ts), the
// background, the dots, the eyes, the gradients and the logo, as a tree of
// QrdxNodes whose markup is the engine's byte for byte.

import 'dart:math' as math;

import 'color/parse_color.dart';
import 'design.dart';
import 'draw/body.dart';
import 'draw/corner_dot.dart';
import 'draw/corner_eye.dart';
import 'draw/logo.dart';
import 'encoder/codeword_map.dart';
import 'encoder/qrcodegen.dart';
import 'js.dart';
import 'node.dart';

const double _defaultSize = 128;
const String _defaultLevel = 'Q';
const String _defaultBg = '#FFFFFF';
const String _defaultFg = '#000000';
const double _defaultImgScale = 0.1;
const double _autoLevelLogoCoverage = 0.07;
const double _logoEcSafety = 0.6;
const double _bgRadiusMax = 0.5;
const double _bgRadiusQuietRatio = 2;

const Map<String, Ecc> _eccOf = {
  'L': Ecc.low,
  'M': Ecc.medium,
  'Q': Ecc.quartile,
  'H': Ecc.high,
};

/// The QR symbol a design draws, before any styling.
class QrdxSymbol {
  /// A symbol.
  const QrdxSymbol({
    required this.version,
    required this.level,
    required this.mask,
    required this.modules,
  });

  /// 1 to 40.
  final int version;

  /// The level encoded (after `autoLevel` and the encoder's free raise).
  final String level;

  /// The mask pattern, 0 to 7.
  final int mask;

  /// Row by row, true for a dark module.
  final List<List<bool>> modules;

  /// Modules across, without the margin (`version * 4 + 17`).
  int get size => modules.length;

  /// The symbol as one string per row, `1` for dark and `0` for light, as
  /// the conformance corpus writes it.
  List<String> get rows => [
        for (final row in modules) row.map((dark) => dark ? '1' : '0').join(),
      ];
}

/// The symbol for `value` at `level`, in the smallest version that holds
/// it, raised for free unless `exactLevel` (the engine's encodeSymbol).
QrCode encodeSymbol(String value, String level, bool exactLevel) =>
    QrCode.encodeSegments(QrSegment.makeSegments(value), _eccOf[level]!,
        boostEcl: !exactLevel);

String _levelName(Ecc ecc) => errorLevels[ecc.ordinalValue];

// --- Design access, with the engine's JavaScript defaults and falsiness ---

double? _num(Object? v) => v is num ? v.toDouble() : null;
bool _truthy(Object? v) =>
    v != null && v != false && v != '' && !(v is num && (v == 0 || v.isNaN));

class _Image {
  _Image(this.raw);
  final Map<String, Object?> raw;
  String get src => raw['src'] as String;
  Object? get width => raw['width'];
  Object? get height => raw['height'];
  double? get x => _num(raw['x']);
  double? get y => _num(raw['y']);
  bool get excavate => _truthy(raw['excavate']);
  double? get padding => _num(raw['padding']);
  String? get shape => raw['shape'] as String?;
  String? get plate => raw['plate'] as String?;

  _Image copyWith(
      {required double width, required double height, double? x, double? y}) {
    return _Image({
      ...raw,
      'width': width,
      'height': height,
      if (x != null) 'x': x,
      if (y != null) 'y': y,
    });
  }
}

class _Settings {
  _Settings(this.x, this.y, this.w, this.h, this.excavation);
  final double x;
  final double y;
  final double w;
  final double h;
  final _Excavation? excavation;
}

class _Excavation {
  _Excavation(this.x, this.y, this.w, this.h);
  final int x;
  final int y;
  final int w;
  final int h;
}

double _orDefault(Object? value, double fallback) =>
    _truthy(value) ? (value as num).toDouble() : fallback;

_Settings? _getImageSettings(
    List<List<bool>> cells, double size, double margin, _Image? image) {
  if (image == null) {
    return null;
  }
  final qrCodeSize = cells.length;
  final defaultSize = (size * _defaultImgScale).floorToDouble();
  final scale = (qrCodeSize + 2 * margin) / size;
  final w = _orDefault(image.width, defaultSize) * scale;
  final h = _orDefault(image.height, defaultSize) * scale;
  final x = image.x == null ? qrCodeSize / 2 - w / 2 : image.x! * scale;
  final y = image.y == null ? qrCodeSize / 2 - h / 2 : image.y! * scale;
  _Excavation? excavation;
  if (image.excavate) {
    final pad = math.max(0.0, image.padding ?? 0) * scale;
    final floorX = (x - pad).floor();
    final floorY = (y - pad).floor();
    final ceilW = (w + x + pad - floorX).ceil();
    final ceilH = (h + y + pad - floorY).ceil();
    excavation = _Excavation(floorX, floorY, ceilW, ceilH);
  }
  return _Settings(x, y, w, h, excavation);
}

class _Code {
  _Code({
    required this.value,
    required this.size,
    required this.margin,
    required this.level,
    required this.autoLevel,
    required this.exactLevel,
  });
  final String value;
  final double size;
  final double margin;
  final String level;
  final bool autoLevel;
  final bool exactLevel;
}

String _resolveErrorLevel(_Code code, _Image? image) {
  var effective = code.level;
  if (code.autoLevel && image != null && effective != 'H') {
    final cells =
        encodeSymbol(code.value, effective, code.exactLevel).getModules();
    final settings = _getImageSettings(cells, code.size, code.margin, image);
    if (settings != null) {
      final ex = settings.excavation;
      final area = ex != null ? ex.w * ex.h : settings.w * settings.h;
      if (area / (cells.length * cells.length) > _autoLevelLogoCoverage) {
        effective = 'H';
      }
    }
  }
  return effective;
}

class _BudgetContext {
  _BudgetContext(this.code, this.cells, this.map);
  final _Code code;
  final List<List<bool>> cells;
  final CodewordMap map;
}

_BudgetContext _budgetContext(_Code code, String level) {
  final qr = encodeSymbol(code.value, level, code.exactLevel);
  return _BudgetContext(code, qr.getModules(),
      getCodewordMap(qr.version, qr.errorCorrectionLevel));
}

bool _withinBudget(_BudgetContext context, _Image image) {
  final cells = context.cells;
  final n = cells.length;
  final settings =
      _getImageSettings(cells, context.code.size, context.code.margin, image);
  if (settings == null) {
    return true;
  }
  final ex = settings.excavation;
  final bx = ex?.x ?? settings.x.floor();
  final by = ex?.y ?? settings.y.floor();
  final bw = ex?.w ?? (settings.x + settings.w).ceil() - settings.x.floor();
  final bh = ex?.h ?? (settings.y + settings.h).ceil() - settings.y.floor();
  final modules = <int>[];
  for (var y = math.max(0, by); y < math.min(n, by + bh); y++) {
    for (var x = math.max(0, bx); x < math.min(n, bx + bw); x++) {
      modules.add(y * n + x);
    }
  }
  final counts = damagedCodewords(context.map, modules);
  final worst = counts.fold<int>(0, math.max);
  return worst <= (context.map.correctable * _logoEcSafety).floor();
}

double _fitLogoWidth(_Code code, String level, double requested,
    _Image Function(double width) layout) {
  final context = _budgetContext(code, level);
  bool fits(double width) => _withinBudget(context, layout(width));
  if (fits(requested)) {
    return requested;
  }
  final step = code.size * 0.005;
  for (var width = requested - step; width > 0; width -= step) {
    if (fits(width)) {
      return width;
    }
  }
  return 0;
}

/// The engine's capImageSettings: the logo unchanged when it fits the
/// budget, else shrunk around its centre to the largest size that does,
/// or null when not even a sliver fits.
_Image? _capImageSettings(_Code code, _Image? image) {
  if (image == null) {
    return null;
  }
  final defaultSize = (code.size * _defaultImgScale).floorToDouble();
  final width = _orDefault(image.width, defaultSize);
  final height = _orDefault(image.height, defaultSize);
  _Image layout(double next) {
    if (next == width) {
      return image;
    }
    final nextHeight = (height * next) / width;
    return image.copyWith(
      width: next,
      height: nextHeight,
      x: image.x == null ? null : image.x! + (width - next) / 2,
      y: image.y == null ? null : image.y! + (height - nextHeight) / 2,
    );
  }

  final requested = code.level;
  _Image? fitAt(String level) {
    final fitted = _fitLogoWidth(code, level, width, layout);
    return fitted > 0 ? layout(fitted) : null;
  }

  final drawn = _resolveErrorLevel(code, image);
  if (drawn == requested) {
    return fitAt(requested);
  }
  final atDrawn = fitAt(drawn);
  if (atDrawn != null && _resolveErrorLevel(code, atDrawn) == drawn) {
    return atDrawn;
  }
  return fitAt(requested);
}

// --- Paints ---

/// A paint as the engine normalises it: a colour string becomes
/// `{type: solid, color}`; objects pass through with their keys' order.
Map<String, Object?> _normalize(Object? color, String fallback) {
  if (!_truthy(color)) {
    return {'type': 'solid', 'color': fallback};
  }
  if (color is String) {
    return {'type': 'solid', 'color': color};
  }
  return (color as Map).map((key, value) => MapEntry('$key', value));
}

bool _isGradient(Map<String, Object?> paint) =>
    paint['type'] == 'linear' ||
    paint['type'] == 'radial' ||
    paint['type'] == 'angular';

String _solidColor(Object? color, String fallback) {
  if (!_truthy(color)) {
    return fallback;
  }
  if (color is String) {
    return color;
  }
  final paint = color as Map;
  if (paint['type'] == 'solid') {
    return paint['color'] as String;
  }
  final stops = paint['stops'];
  if (stops is List && stops.isNotEmpty) {
    final first = (stops.first as Map)['color'];
    if (_truthy(first)) {
      return first as String;
    }
  }
  return fallback;
}

class _Def {
  _Def(this.id, this.element);
  final String id;
  final QrdxNode element;
}

String _gradientId(String prefix, Object seed) =>
    '$prefix-${hashString(jsonStringify(seed))}';

List<QrdxNode> _stops(List<Object?> stops) => [
      for (final stop in stops.cast<Map<Object?, Object?>>())
        () {
          final split = splitAlpha(stop['color'] as String);
          return QrdxNode('stop', {
            'offset': '${jsNum(stop['offset'] as num)}%',
            'stop-color': split.color,
            if (split.opacity != null) 'stop-opacity': jsNum(split.opacity!),
          });
        }(),
    ];

double _angleOf(Map<String, Object?> gradient) => _num(gradient['angle']) ?? 0;

QrdxNode _linear(String id, Map<String, Object?> gradient, double x1, double y1,
        double x2, double y2) =>
    QrdxNode(
        'linearGradient',
        {
          'gradientUnits': 'userSpaceOnUse',
          'id': id,
          'x1': fmt(x1),
          'x2': fmt(x2),
          'y1': fmt(y1),
          'y2': fmt(y2),
        },
        _stops(gradient['stops']! as List<Object?>));

QrdxNode _radial(String id, Map<String, Object?> gradient, double cx, double cy,
        double r) =>
    QrdxNode(
        'radialGradient',
        {
          'cx': fmt(cx),
          'cy': fmt(cy),
          'fx': fmt(cx),
          'fy': fmt(cy),
          'gradientUnits': 'userSpaceOnUse',
          'id': id,
          'r': fmt(r),
        },
        _stops(gradient['stops']! as List<Object?>));

_Def? _gradientDef(Map<String, Object?> paint, double size, String prefix) {
  if (paint['type'] == 'solid') {
    return null;
  }
  final id = _gradientId(prefix, [paint, size]);
  if (paint['type'] == 'linear') {
    final radians = (_angleOf(paint) * math.pi) / 180;
    final center = size / 2;
    final length = math.sqrt(size * size + size * size) / 2;
    return _Def(
        id,
        _linear(
          id,
          paint,
          center - length * math.cos(radians),
          center - length * math.sin(radians),
          center + length * math.cos(radians),
          center + length * math.sin(radians),
        ));
  }
  if (paint['type'] == 'radial') {
    return _Def(id, _radial(id, paint, size / 2, size / 2, (size / 2) * 0.97));
  }
  return null;
}

_Def? _cornerGradientDef(Map<String, Object?> paint, double cornerX,
    double cornerY, double cornerSize, String cornerType, String prefix) {
  if (paint['type'] == 'solid') {
    return null;
  }
  final id =
      _gradientId(prefix, [paint, cornerX, cornerY, cornerSize, cornerType]);
  if (paint['type'] == 'linear') {
    final angle = _angleOf(paint);
    var effective = angle;
    if (angle == 0) {
      effective = cornerType == 'top-right'
          ? 90
          : (cornerType == 'bottom-left' ? 270 : 0);
    }
    final radians = (effective * math.pi) / 180;
    final centerX = cornerX + cornerSize / 2;
    final centerY = cornerY + cornerSize / 2;
    final length =
        math.sqrt(cornerSize * cornerSize + cornerSize * cornerSize) / 2;
    return _Def(
        id,
        _linear(
          id,
          paint,
          centerX - length * math.cos(radians),
          centerY - length * math.sin(radians),
          centerX + length * math.cos(radians),
          centerY + length * math.sin(radians),
        ));
  }
  if (paint['type'] == 'radial') {
    final centerX = cornerX + cornerSize / 2;
    final centerY = cornerY + cornerSize / 2;
    return _Def(
        id, _radial(id, paint, centerX, centerY, (cornerSize / 2) * 0.97));
  }
  return null;
}

/// `fill` and `fill-opacity` for a paint: `url(#id)` for a gradient,
/// otherwise the solid colour with its alpha split out.
Map<String, String> _fillProps(
    Object? color, String? gradientId, String fallback) {
  if (gradientId != null) {
    return {'fill': 'url(#$gradientId)'};
  }
  final normalized = _normalize(color, fallback);
  final solid =
      normalized['type'] == 'solid' ? normalized['color'] as String : fallback;
  final split = splitAlpha(solid);
  return {
    'fill': split.color,
    if (split.opacity != null) 'fill-opacity': jsNum(split.opacity!),
  };
}

// --- The tree ---

List<List<bool>> _excavate(List<List<bool>> modules, _Excavation ex) {
  return [
    for (var y = 0; y < modules.length; y++)
      if (y < ex.y || y >= ex.y + ex.h)
        modules[y]
      else
        [
          for (var x = 0; x < modules[y].length; x++)
            x < ex.x || x >= ex.x + ex.w ? modules[y][x] : false,
        ],
  ];
}

String _withdrawn(Map<String, String> names, String value) =>
    names[value] ?? value;

/// A design drawn: the symbol and the drawing's tree.
class RenderResult {
  RenderResult(this.symbol, this.root);

  /// The symbol drawn.
  final QrdxSymbol symbol;

  /// The `<svg>` element.
  final QrdxNode root;
}

/// Draws `value` with `design` (validated design JSON of tier T1).
RenderResult renderTree(String value, Map<String, Object?> design) {
  final size = _num(design['size']) ?? _defaultSize;
  final level = design['level'] as String? ?? _defaultLevel;
  final Object bgColor = design['bgColor'] ?? _defaultBg;
  final Object fgColor = design['fgColor'] ?? _defaultFg;
  final eyeColor = design['eyeColor'];
  final dotColor = design['dotColor'];
  final bodyPattern = _withdrawn(
      withdrawnBodyPatterns, design['bodyPattern'] as String? ?? 'circle');
  final cornerEyePattern = design['cornerEyePattern'] as String?;
  final cornerEyeDotPattern = design['cornerEyeDotPattern'] as String?;
  final margin = _num(design['margin']) ?? 0;
  final eyeColors = design['eyeColors'] as Map<Object?, Object?>?;
  final eyeShapes = design['eyeShapes'] as Map<Object?, Object?>?;
  final moduleScale = _num(design['moduleScale']);
  final autoLevel = design['autoLevel'] == true;
  final exactLevel = design['exactLevel'] == true;
  final eyeGradient = design['eyeGradient'];
  final bgRadius = _num(design['bgRadius']);
  final backdrop = design['backdrop'] as String?;
  final rawImage = design['imageSettings'];

  final code = _Code(
    value: value,
    size: size,
    margin: margin,
    level: level,
    autoLevel: autoLevel,
    exactLevel: exactLevel,
  );
  final imageSettings = _capImageSettings(
      code,
      rawImage == null
          ? null
          : _Image((rawImage as Map).cast<String, Object?>()));
  final effectiveLevel = _resolveErrorLevel(code, imageSettings);
  final qrCode = encodeSymbol(value, effectiveLevel, exactLevel);
  final symbol = QrdxSymbol(
    version: qrCode.version,
    level: _levelName(qrCode.errorCorrectionLevel),
    mask: qrCode.mask,
    modules: [for (final row in qrCode.getModules()) List<bool>.of(row)],
  );
  var cells = qrCode.getModules();
  final layoutMargin = margin;

  // Rounded corners on the background, capped by the quiet zone
  var radiusShare = 0.0;
  if (bgRadius != null &&
      bgRadius.isFinite &&
      bgRadius > 0 &&
      layoutMargin > 0) {
    final limit = math.min(
        _bgRadiusMax,
        (_bgRadiusQuietRatio * layoutMargin) /
            (cells.length + 2 * layoutMargin));
    radiusShare = math.min(bgRadius, limit);
  }

  final numCells = cells.length + layoutMargin * 2;
  final calculated =
      _getImageSettings(cells, size, layoutMargin, imageSettings);
  QrdxNode? image;
  if (imageSettings != null && calculated != null) {
    if (calculated.excavation != null) {
      cells = _excavate(cells, calculated.excavation!);
    }
    final pixelRatio = size / numCells;
    image = renderLogo(
      src: imageSettings.src,
      shape: imageSettings.shape,
      plate: imageSettings.plate,
      box: LogoBox(
        (calculated.x + layoutMargin) * pixelRatio,
        (calculated.y + layoutMargin) * pixelRatio,
        calculated.w * pixelRatio,
        calculated.h * pixelRatio,
      ),
    );
  }

  final pixelSize = size / numCells;
  final qrSize = cells.length;
  final cornerSize = 7 * pixelSize;
  final cornerDotRadius = 1.5 * pixelSize;

  final dataCircles = dataModules(cells,
      margin: layoutMargin,
      pixelSize: pixelSize,
      pattern: bodyPattern,
      scale: moduleScale);

  final normalizedBg = _normalize(bgColor, _defaultBg);
  final normalizedFg = _normalize(fgColor, _defaultFg);
  final bgGradient = _gradientDef(normalizedBg, size, 'bg-color');
  final fgGradient = _gradientDef(normalizedFg, size, 'fg-color');
  final bgFill = _fillProps(bgColor, bgGradient?.id, _defaultBg);
  final fgFill = _fillProps(fgColor, fgGradient?.id, _defaultFg);

  final topLeftX = layoutMargin * pixelSize;
  final topLeftY = layoutMargin * pixelSize;
  final topRightX = (qrSize - 7 + layoutMargin) * pixelSize;
  final topRightY = layoutMargin * pixelSize;
  final bottomLeftX = layoutMargin * pixelSize;
  final bottomLeftY = (qrSize - 7 + layoutMargin) * pixelSize;

  final fgSolid = _solidColor(fgColor, _defaultFg);
  Map<Object?, Object?>? eyeOverride(String position) =>
      eyeColors?[position] as Map<Object?, Object?>?;
  Object? outerColor(String position) =>
      eyeOverride(position)?['outer'] ?? eyeColor;
  Object? innerColor(String position) =>
      eyeOverride(position)?['inner'] ?? dotColor;

  _Def? cornerGradient(Object? color, double cornerX, double cornerY,
      String type, String prefix) {
    final normalized = _normalize(color, fgSolid);
    if (!_isGradient(normalized)) {
      return null;
    }
    if (eyeGradient == 'code') {
      final sameAsDots =
          jsonStringify(normalized) == jsonStringify(normalizedFg);
      return _gradientDef(normalized, size, sameAsDots ? 'fg-color' : prefix);
    }
    return _cornerGradientDef(
        normalized, cornerX, cornerY, cornerSize, type, prefix);
  }

  ({String outer, String inner}) eyeShapeOf(String position) {
    final own = eyeShapes?[position] as Map<Object?, Object?>?;
    return (
      outer: _withdrawn(withdrawnEyePatterns,
          own?['outer'] as String? ?? cornerEyePattern ?? 'gear'),
      inner: _withdrawn(withdrawnEyeCenterPatterns,
          own?['inner'] as String? ?? cornerEyeDotPattern ?? 'circle'),
    );
  }

  final corners = [
    ('topLeft', topLeftX, topLeftY, 'top-left', '0-0'),
    ('topRight', topRightX, topRightY, 'top-right', '1-0'),
    ('bottomLeft', bottomLeftX, bottomLeftY, 'bottom-left', '0-1'),
  ];
  final eyeGradients = [
    for (final c in corners)
      cornerGradient(
          outerColor(c.$1), c.$2, c.$3, c.$4, 'corners-square-color-${c.$5}'),
  ];
  final dotGradients = [
    for (final c in corners)
      cornerGradient(
          innerColor(c.$1), c.$2, c.$3, c.$4, 'corners-dot-color-${c.$5}'),
  ];

  final defs = <QrdxNode>[];
  final seen = <String>{};
  for (final def in [
    bgGradient,
    fgGradient,
    ...eyeGradients,
    ...dotGradients
  ]) {
    if (def != null && seen.add(def.id)) {
      defs.add(def.element);
    }
  }

  QrdxNode background() {
    final px = jsNum(size);
    if (radiusShare > 0) {
      final radius = fmt(radiusShare * size);
      final backdropFill =
          backdrop != null && backdrop.isNotEmpty ? splitAlpha(backdrop) : null;
      return QrdxNode('_fragment', {}, [
        if (backdropFill != null)
          QrdxNode('rect', {
            'data-qrdx-look': 'backdrop',
            'fill': backdropFill.color,
            if (backdropFill.opacity != null)
              'fill-opacity': jsNum(backdropFill.opacity!),
            'height': px,
            'width': px,
            'x': '0',
            'y': '0',
          }),
        QrdxNode('rect', {
          ...bgFill,
          'height': px,
          'rx': radius,
          'ry': radius,
          'width': px,
          'x': '0',
          'y': '0',
        }),
      ]);
    }
    return QrdxNode('rect', {
      ...bgFill,
      'height': px,
      'width': px,
      'x': '0',
      'y': '0',
    });
  }

  final children = <QrdxNode>[
    QrdxNode('defs', {}, defs),
    ..._flatten(background()),
    QrdxNode('g', Map.of(fgFill), dataCircles),
  ];
  for (var i = 0; i < corners.length; i++) {
    final c = corners[i];
    final shapes = eyeShapeOf(c.$1);
    final framePath = cornerEyePath(c.$2, c.$3, cornerSize, shapes.outer, c.$4);
    final eyeFill = _fillProps(outerColor(c.$1), eyeGradients[i]?.id, fgSolid);
    final dotFill = _fillProps(innerColor(c.$1), dotGradients[i]?.id, fgSolid);
    children
      ..add(QrdxNode('g', eyeFill, [
        QrdxNode('path', {
          'd': framePath,
          'fill-rule': 'evenodd',
          'transform': 'rotate(0,${fmt(c.$2 + cornerSize / 2)},'
              '${fmt(c.$3 + cornerSize / 2)})',
        }),
      ]))
      ..add(QrdxNode('g', dotFill, [
        cornerDot(c.$2 + cornerSize / 2, c.$3 + cornerSize / 2, cornerDotRadius,
            shapes.inner, c.$4),
      ]));
  }
  if (image != null) {
    children.add(image);
  }

  final px = jsNum(size);
  final root = QrdxNode(
      'svg',
      {
        'height': px,
        'viewBox': '0 0 $px $px',
        'width': px,
        'xmlns': 'http://www.w3.org/2000/svg',
      },
      children);
  return RenderResult(symbol, root);
}

List<QrdxNode> _flatten(QrdxNode node) =>
    node.tag == '_fragment' ? node.children : [node];

/// The symbol a design draws, encoded the way [renderTree] encodes it (the
/// logo held to its budget, then `autoLevel` and `exactLevel`).
QrdxSymbol symbolFor(String value, Map<String, Object?> design) {
  final code = _Code(
    value: value,
    size: _num(design['size']) ?? _defaultSize,
    margin: _num(design['margin']) ?? 0,
    level: design['level'] as String? ?? _defaultLevel,
    autoLevel: design['autoLevel'] == true,
    exactLevel: design['exactLevel'] == true,
  );
  final rawImage = design['imageSettings'];
  final image = _capImageSettings(
      code,
      rawImage == null
          ? null
          : _Image((rawImage as Map).cast<String, Object?>()));
  final qr =
      encodeSymbol(value, _resolveErrorLevel(code, image), code.exactLevel);
  return QrdxSymbol(
    version: qr.version,
    level: _levelName(qr.errorCorrectionLevel),
    mask: qr.mask,
    modules: [for (final row in qr.getModules()) List<bool>.of(row)],
  );
}
