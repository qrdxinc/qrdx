// The data modules (the engine's generateDataCircles in utils.tsx and
// body-patterns.tsx): the nine original patterns drawn module by module,
// and the shaped patterns drawn as one unioned path.

import 'dart:math' as math;

import '../js.dart';
import '../node.dart';
import 'shapes.dart';

/// Body patterns drawn as one path of unioned modules.
const List<String> shapedBodyPatterns = [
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

/// Smallest `moduleScale` each pattern still decodes at.
const Map<String, double> moduleScaleFloor = {
  'circle': 0.95,
  'circle-large': 0.85,
  'square': 0.75,
  'diamond': 0.95,
  'pacman': 0.9,
  'rounded': 0.75,
  'vertical-line': 0.8,
  'liquid': 0.75,
  'liquid-horizontal': 0.85,
  'liquid-vertical': 0.85,
  'classy': 0.7,
  'classy-rounded': 0.7,
  'leaf': 0.75,
  'plus': 0.8,
  'hexagon': 0.75,
  'star': 0.85,
  'heart': 0.85,
  'random-dots': 0.85,
  'mosaic': 0.8,
  'octagon': 0.8,
  'stitch': 0.65,
  'pixel': 0.9,
};

/// Smallest and largest `moduleScale`.
const double moduleScaleMin = 0.5;

/// Largest `moduleScale`.
const double moduleScaleMax = 1;

/// `moduleScale` clamped to the supported range (1 when unset) and to the
/// smallest size `pattern` still scans at.
double clampModuleScale(double? scale, [String? pattern]) {
  if (scale == null || !scale.isFinite) {
    return 1;
  }
  final floor =
      pattern != null ? (moduleScaleFloor[pattern] ?? 1.0) : moduleScaleMin;
  return math.min(
      moduleScaleMax, math.max(math.max(moduleScaleMin, floor), scale));
}

bool _isFinder(int x, int y, int size) =>
    (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);

List<int> _alignmentPositions(int version, int size) {
  if (version == 1) {
    return [];
  }
  final count = version ~/ 7 + 2;
  final step = version == 32
      ? 26
      : ((version * 4 + 4) + (count * 2 - 2) - 1) ~/ (count * 2 - 2) * 2;
  final result = <int>[6];
  for (var pos = size - 7; result.length < count; pos -= step) {
    result.insert(1, pos);
  }
  return result;
}

/// True for modules inside an alignment pattern.
bool Function(int x, int y) alignmentMask(int size) {
  final positions = (size - 17) % 4 == 0
      ? _alignmentPositions((size - 17) ~/ 4, size)
      : <int>[];
  final last = positions.length - 1;
  final centers = <(int, int)>[];
  for (var i = 0; i < positions.length; i++) {
    for (var j = 0; j < positions.length; j++) {
      if (!((i == 0 && j == 0) ||
          (i == 0 && j == last) ||
          (i == last && j == 0))) {
        centers.add((positions[i], positions[j]));
      }
    }
  }
  return (x, y) =>
      centers.any((c) => (x - c.$1).abs() <= 2 && (y - c.$2).abs() <= 2);
}

const double _circleMixedSmall = 0.9;

String _rotate(num angle, double cx, double cy) =>
    'rotate(${fmt(angle)},${fmt(cx)},${fmt(cy)})';

/// The data modules of `modules` drawn in `pattern`, as the children of the
/// body's `<g>`.
List<QrdxNode> dataModules(
  List<List<bool>> modules, {
  required double margin,
  required double pixelSize,
  String pattern = 'circle',
  double? scale,
}) {
  if (shapedBodyPatterns.contains(pattern)) {
    final paths = _shapedBodyPaths(modules,
        margin: margin, cell: pixelSize, pattern: pattern, scale: scale);
    return [
      if (paths.shapes.isNotEmpty) QrdxNode('path', {'d': paths.shapes.join()}),
      if (paths.solid.isNotEmpty) QrdxNode('path', {'d': paths.solid.join()}),
    ];
  }
  final s = clampModuleScale(scale, pattern);
  final shapes = <QrdxNode>[];
  final qrSize = modules.length;
  final radius = pixelSize * 0.45;
  final isAlignmentModule = alignmentMask(qrSize);

  for (var y = 0; y < qrSize; y++) {
    final row = modules[y];
    for (var x = 0; x < row.length; x++) {
      if (!row[x] || _isFinder(x, y, qrSize)) {
        continue;
      }
      final cx = (x + 0.5 + margin) * pixelSize;
      final cy = (y + 0.5 + margin) * pixelSize;
      if (isAlignmentModule(x, y)) {
        shapes.add(QrdxNode('rect', {
          'height': fmt(pixelSize),
          'width': fmt(pixelSize),
          'x': fmt(cx - pixelSize / 2),
          'y': fmt(cy - pixelSize / 2),
        }));
        continue;
      }
      QrdxNode shape;
      switch (pattern) {
        case 'circle-large':
          shape = QrdxNode('circle', {
            'cx': fmt(cx),
            'cy': fmt(cy),
            'r': fmt(pixelSize * 0.5),
            'transform': _rotate(0, cx, cy),
          });
        case 'small-square':
        case 'diamond':
          final halfSize = pixelSize * 0.357143;
          final side = pixelSize * 0.714286;
          shape = QrdxNode('path', {
            'd': 'M ${fmt(cx - halfSize)} ${fmt(cy - halfSize)}v ${fmt(side)}'
                'h ${fmt(side)}v -${fmt(side)}z',
            'transform': _rotate(pattern == 'diamond' ? 45 : 0, cx, cy),
          });
        case 'circle-mixed':
          final factor = (x + y) % 3 == 0
              ? _circleMixedSmall
              : ((x + y) % 2 == 0 ? 1.0 : 1.25);
          shape = QrdxNode('circle', {
            'cx': fmt(cx),
            'cy': fmt(cy),
            'r': fmt(radius * factor),
            'transform': _rotate(0, cx, cy),
          });
        case 'pacman':
          final halfWidth = pixelSize * 0.5;
          final halfHeight = pixelSize * 0.357143;
          final side = pixelSize * 0.714286;
          shape = QrdxNode('path', {
            'd': 'M ${fmt(cx - halfWidth)} ${fmt(cy - halfHeight)}'
                'v ${fmt(side)}h ${fmt(halfWidth)}'
                'a ${fmt(halfWidth * 0.5)} ${fmt(halfWidth * 0.5)}, 0, 0, 0, 0 '
                '-${fmt(side)}h -${fmt(halfWidth)}v -${fmt(side)}z',
            'transform': _rotate((x + y) % 2 == 0 ? 0 : 90, cx, cy),
          });
        case 'rounded':
          final halfSize = pixelSize * 0.5;
          final cornerRadius = pixelSize * 0.2;
          shape = QrdxNode('rect', {
            'height': fmt(pixelSize),
            'rx': fmt(cornerRadius),
            'ry': fmt(cornerRadius),
            'transform': _rotate(0, cx, cy),
            'width': fmt(pixelSize),
            'x': fmt(cx - halfSize),
            'y': fmt(cy - halfSize),
          });
        case 'square':
          final halfSize = pixelSize * 0.5;
          shape = QrdxNode('rect', {
            'height': fmt(pixelSize),
            'transform': _rotate(0, cx, cy),
            'width': fmt(pixelSize),
            'x': fmt(cx - halfSize),
            'y': fmt(cy - halfSize),
          });
        case 'vertical-line':
          final lineHeight = pixelSize * 0.714286;
          final lineWidth = pixelSize;
          shape = QrdxNode('path', {
            'd': 'M ${fmt(cx - pixelSize * 0.5)} ${fmt(cy - lineHeight * 0.5)}'
                'v ${fmt(lineHeight)}h ${fmt(lineWidth)}v -${fmt(lineHeight)}z',
            'transform': _rotate(90, cx, cy),
          });
        default:
          shape = QrdxNode('circle', {
            'cx': fmt(cx),
            'cy': fmt(cy),
            'r': fmt(radius),
            'transform': _rotate(0, cx, cy),
          });
      }
      if (s != 1) {
        shape = QrdxNode('g', {
          'transform': 'translate(${fmt(cx)},${fmt(cy)}) '
              'scale(${fmt(s, scaleDecimals)}) translate(${fmt(-cx)},${fmt(-cy)})',
        }, [
          shape,
        ]);
      }
      shapes.add(shape);
    }
  }
  return shapes;
}

class _Connected {
  const _Connected(this.horizontal, this.vertical, this.thickness, this.radius,
      this.fillets);
  final bool horizontal;
  final bool vertical;
  final double thickness;
  final double Function(int corner) radius;
  final bool fillets;
}

double _one(int corner) => 1;
double _zero(int corner) => 0;
double _classy(int corner) => corner == 0 || corner == 2 ? 1 : 0;
double _classyRounded(int corner) => corner == 0 || corner == 2 ? 1 : 0.4;

const Map<String, _Connected> _connected = {
  'liquid': _Connected(true, true, 1, _one, true),
  'liquid-horizontal': _Connected(true, false, 0.86, _one, false),
  'liquid-vertical': _Connected(false, true, 0.86, _one, false),
  'classy': _Connected(true, true, 1, _classy, false),
  'classy-rounded': _Connected(true, true, 1, _classyRounded, false),
  'pixel': _Connected(true, true, 1, _zero, false),
};

String _moduleShape(
    String pattern, double cx, double cy, double unit, int x, int y) {
  switch (pattern) {
    case 'horizontal-line':
      final h = unit * 0.43;
      return roundedRectPath(cx - unit / 2, cy - h, unit, 2 * h);
    case 'leaf':
      final h = unit * 0.5;
      return roundedRectPath(cx - h, cy - h, 2 * h, 2 * h,
          [unit * 0.4, unit * 0.05, unit * 0.4, unit * 0.05]);
    case 'plus':
      final a = unit * 0.22;
      final l = unit * 0.5;
      return polygonPath([
        (cx - a, cy - l),
        (cx + a, cy - l),
        (cx + a, cy - a),
        (cx + l, cy - a),
        (cx + l, cy + a),
        (cx + a, cy + a),
        (cx + a, cy + l),
        (cx - a, cy + l),
        (cx - a, cy + a),
        (cx - l, cy + a),
        (cx - l, cy - a),
        (cx - a, cy - a),
      ]);
    case 'hexagon':
      return polygonPath(regularPolygon(cx, cy, unit * 0.54, 6));
    case 'star':
      return polygonPath(
          starPoints(cx, cy + unit * 0.04, unit * 0.62, unit * 0.34));
    case 'heart':
      return heartPath(cx, cy + unit * 0.02, unit * 1.08);
    case 'random-dots':
      return circlePath(cx, cy, unit * (0.38 + 0.15 * hash2(x, y)));
    case 'mosaic':
      final h = (unit * (0.8 + 0.14 * hash2(x, y, 1))) / 2;
      final corners = <Point>[
        (cx - h, cy - h),
        (cx + h, cy - h),
        (cx + h, cy + h),
        (cx - h, cy + h),
      ];
      return polygonPath(
          rotatePoints(corners, cx, cy, (hash2(x, y, 2) - 0.5) * 16));
    case 'octagon':
      return polygonPath(regularPolygon(
          cx, cy, (unit * 0.48) / math.cos(math.pi / 8), 8, 22.5));
    case 'stitch':
      return stitchPath(cx, cy, unit);
    default:
      return circlePath(cx, cy, unit * 0.45);
  }
}

({List<String> shapes, List<String> solid}) _shapedBodyPaths(
  List<List<bool>> modules, {
  required double margin,
  required double cell,
  required String pattern,
  double? scale,
}) {
  final s = clampModuleScale(scale, pattern);
  final size = modules.length;
  final isAlignment = alignmentMask(size);
  bool dark(int x, int y) =>
      x >= 0 &&
      y >= 0 &&
      x < size &&
      y < size &&
      modules[y][x] &&
      !_isFinder(x, y, size);
  double centerOf(int v) => (v + 0.5 + margin) * cell;

  final solid = <String>[];
  final shapes = <String>[];
  final style = _connected[pattern];

  for (var y = 0; y < size; y++) {
    for (var x = 0; x < size; x++) {
      if (!dark(x, y)) {
        continue;
      }
      final cx = centerOf(x);
      final cy = centerOf(y);
      if (isAlignment(x, y)) {
        final side = cell;
        solid.add('M${fmt(cx - side / 2)} ${fmt(cy - side / 2)}h${fmt(side)}'
            'v${fmt(side)}h${fmt(-side)}z');
        continue;
      }
      if (style == null) {
        shapes.add(_moduleShape(pattern, cx, cy, cell * s, x, y));
        continue;
      }
      final h = (cell * style.thickness * s) / 2;
      final east = style.horizontal && dark(x + 1, y);
      final west = style.horizontal && dark(x - 1, y);
      final north = style.vertical && dark(x, y - 1);
      final south = style.vertical && dark(x, y + 1);
      final exposed = [
        !(north || west),
        !(north || east),
        !(south || east),
        !(south || west),
      ];
      if (pattern == 'pixel') {
        shapes.add(pixelTilePath(
            cx - h, cy - h, 2 * h, exposed, cell * s * pixelStep));
      } else {
        final radii = [
          for (var corner = 0; corner < 4; corner++)
            exposed[corner] ? h * style.radius(corner) : 0.0,
        ];
        shapes.add(roundedRectPath(cx - h, cy - h, 2 * h, 2 * h, radii));
      }
      if (2 * h < cell) {
        if (east) {
          shapes.add(roundedRectPath(cx, cy - h, cell, 2 * h));
        }
        if (south) {
          shapes.add(roundedRectPath(cx - h, cy, 2 * h, cell));
        }
      }
    }
  }

  // Smooth inside corners: a light module whose two neighbours and the
  // diagonal between them are dark gets a small concave fillet.
  if (style != null && style.fillets && s == 1) {
    final r = cell * 0.3;
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        if (dark(x, y) || _isFinder(x, y, size)) {
          continue;
        }
        final x0 = centerOf(x) - cell / 2;
        final y0 = centerOf(y) - cell / 2;
        final x1 = x0 + cell;
        final y1 = y0 + cell;
        if (dark(x - 1, y) && dark(x, y - 1) && dark(x - 1, y - 1)) {
          shapes
              .add('M${fmt(x0)} ${fmt(y0)}h${fmt(r)}A${fmt(r)} ${fmt(r)} 0 0 0 '
                  '${fmt(x0)} ${fmt(y0 + r)}Z');
        }
        if (dark(x + 1, y) && dark(x, y - 1) && dark(x + 1, y - 1)) {
          shapes
              .add('M${fmt(x1)} ${fmt(y0)}v${fmt(r)}A${fmt(r)} ${fmt(r)} 0 0 0 '
                  '${fmt(x1 - r)} ${fmt(y0)}Z');
        }
        if (dark(x + 1, y) && dark(x, y + 1) && dark(x + 1, y + 1)) {
          shapes.add(
              'M${fmt(x1)} ${fmt(y1)}h${fmt(-r)}A${fmt(r)} ${fmt(r)} 0 0 0 '
              '${fmt(x1)} ${fmt(y1 - r)}Z');
        }
        if (dark(x - 1, y) && dark(x, y + 1) && dark(x - 1, y + 1)) {
          shapes.add(
              'M${fmt(x0)} ${fmt(y1)}v${fmt(-r)}A${fmt(r)} ${fmt(r)} 0 0 0 '
              '${fmt(x0 + r)} ${fmt(y1)}Z');
        }
      }
    }
  }

  return (shapes: shapes, solid: solid);
}
