// Geometry primitives for the module, eye and eye-centre shapes (the
// engine's shapes.ts and texture-patterns.ts). Every shape is path data
// with absolute coordinates through `fmt`, as the engine writes it.

import 'dart:math' as math;

import '../js.dart';

/// A point.
typedef Point = (double, double);

/// Closed polygon through `points`.
String polygonPath(List<Point> points) {
  if (points.isEmpty) {
    return '';
  }
  final out = StringBuffer('M${fmt(points[0].$1)} ${fmt(points[0].$2)}');
  for (var i = 1; i < points.length; i++) {
    out.write('L${fmt(points[i].$1)} ${fmt(points[i].$2)}');
  }
  out.write('Z');
  return out.toString();
}

/// Clockwise circle as two arcs.
String circlePath(double cx, double cy, double r) =>
    'M${fmt(cx - r)} ${fmt(cy)}A${fmt(r)} ${fmt(r)} 0 1 1 ${fmt(cx + r)} '
    '${fmt(cy)}A${fmt(r)} ${fmt(r)} 0 1 1 ${fmt(cx - r)} ${fmt(cy)}Z';

/// Rectangle with its own radius per corner, clockwise from the top-left.
String roundedRectPath(double x, double y, double width, double height,
    [List<double> radii = const [0, 0, 0, 0]]) {
  final limit = math.min(width, height) / 2;
  final r = radii.map((v) => math.max(0.0, math.min(v, limit))).toList();
  final tl = r[0];
  final tr = r[1];
  final br = r[2];
  final bl = r[3];
  String arc(double radius, double toX, double toY) => radius > 0
      ? 'A${fmt(radius)} ${fmt(radius)} 0 0 1 ${fmt(toX)} ${fmt(toY)}'
      : '';
  return 'M${fmt(x + tl)} ${fmt(y)}'
      'H${fmt(x + width - tr)}${arc(tr, x + width, y + tr)}'
      'V${fmt(y + height - br)}${arc(br, x + width - br, y + height)}'
      'H${fmt(x + bl)}${arc(bl, x, y + height - bl)}'
      'V${fmt(y + tl)}${arc(tl, x + tl, y)}Z';
}

/// [roundedRectPath] with one radius for every corner.
String roundedRectPathAll(
        double x, double y, double width, double height, double radius) =>
    roundedRectPath(x, y, width, height, [radius, radius, radius, radius]);

/// Square with `cut` chamfered off each corner, clockwise from the top.
List<Point> octagonPoints(double x, double y, double size, double cut) => [
      (x + cut, y),
      (x + size - cut, y),
      (x + size, y + cut),
      (x + size, y + size - cut),
      (x + size - cut, y + size),
      (x + cut, y + size),
      (x, y + size - cut),
      (x, y + cut),
    ];

/// Points of a regular polygon (clockwise), the first at `rotation` degrees.
List<Point> regularPolygon(double cx, double cy, double radius, int sides,
    [double rotation = -90]) {
  return List.generate(sides, (i) {
    final angle = ((rotation + (360 / sides) * i) * math.pi) / 180;
    return (cx + radius * math.cos(angle), cy + radius * math.sin(angle));
  });
}

/// Points of a star with `points` tips, the first straight up.
List<Point> starPoints(double cx, double cy, double outer, double inner,
    [int points = 5]) {
  return List.generate(points * 2, (i) {
    final radius = i % 2 == 0 ? outer : inner;
    final angle = -math.pi / 2 + (math.pi / points) * i;
    return (cx + radius * math.cos(angle), cy + radius * math.sin(angle));
  });
}

/// Points of a superellipse |x/a|^e + |y/b|^e = 1, clockwise from the right.
List<Point> superellipsePoints(double cx, double cy, double a, double b,
    [double exponent = 4, int steps = 64]) {
  return List.generate(steps, (i) {
    final t = (2 * math.pi * i) / steps;
    final cos = math.cos(t);
    final sin = math.sin(t);
    return (
      cx + a * cos.sign * math.pow(cos.abs(), 2 / exponent),
      cy + b * sin.sign * math.pow(sin.abs(), 2 / exponent),
    );
  });
}

/// Heart centred on (cx, cy), `size` wide, clockwise from the top notch.
String heartPath(double cx, double cy, double size) {
  final s = size / 2;
  String p(double x, double y) => '${fmt(cx + x * s)} ${fmt(cy + y * s)}';
  return 'M${p(0, -0.52)}'
      'C${p(0.18, -0.92)} ${p(0.98, -0.94)} ${p(1, -0.34)}'
      'C${p(1, 0.12)} ${p(0.5, 0.48)} ${p(0, 0.92)}'
      'C${p(-0.5, 0.48)} ${p(-1, 0.12)} ${p(-1, -0.34)}'
      'C${p(-0.98, -0.94)} ${p(-0.18, -0.92)} ${p(0, -0.52)}Z';
}

/// `points` rotated by `degrees` around (cx, cy).
List<Point> rotatePoints(
    List<Point> points, double cx, double cy, double degrees) {
  if (degrees == 0) {
    return points;
  }
  final angle = (degrees * math.pi) / 180;
  final cos = math.cos(angle);
  final sin = math.sin(angle);
  return [
    for (final (x, y) in points)
      (
        cx + (x - cx) * cos - (y - cy) * sin,
        cy + (x - cx) * sin + (y - cy) * cos,
      ),
  ];
}

/// Rectangle whose corners are scooped out by concave quarter circles.
String scoopedRectPath(
    double x, double y, double width, double height, double scoop) {
  final s = math.max(0.0, math.min(scoop, math.min(width, height) / 2));
  String arc(double toX, double toY) =>
      'A${fmt(s)} ${fmt(s)} 0 0 0 ${fmt(toX)} ${fmt(toY)}';
  return 'M${fmt(x + s)} ${fmt(y)}'
      'H${fmt(x + width - s)}${arc(x + width, y + s)}'
      'V${fmt(y + height - s)}${arc(x + width - s, y + height)}'
      'H${fmt(x + s)}${arc(x, y + height - s)}'
      'V${fmt(y + s)}${arc(x + s, y)}Z';
}

/// Rectangle with a square notch of side `notch` cut from each corner.
String notchedRectPath(
    double x, double y, double width, double height, double notch) {
  final n = math.max(0.0, math.min(notch, math.min(width, height) / 2));
  return polygonPath([
    (x + n, y),
    (x + width - n, y),
    (x + width - n, y + n),
    (x + width, y + n),
    (x + width, y + height - n),
    (x + width - n, y + height - n),
    (x + width - n, y + height),
    (x + n, y + height),
    (x + n, y + height - n),
    (x, y + height - n),
    (x, y + n),
    (x + n, y + n),
  ]);
}

/// Rounded square whose sides pinch in slightly.
String cushionPath(
    double x, double y, double size, double radius, double pinch) {
  final r = radius;
  final mid = size / 2;
  final pull = (mid - r) * 0.55;
  String p(double px, double py) => '${fmt(x + px)} ${fmt(y + py)}';
  return 'M${p(r, 0)}'
      'C${p(r + pull, 0)} ${p(mid - pull, pinch)} ${p(mid, pinch)}'
      'C${p(mid + pull, pinch)} ${p(size - r - pull, 0)} ${p(size - r, 0)}'
      'A${fmt(r)} ${fmt(r)} 0 0 1 ${p(size, r)}'
      'C${p(size, r + pull)} ${p(size - pinch, mid - pull)} '
      '${p(size - pinch, mid)}'
      'C${p(size - pinch, mid + pull)} ${p(size, size - r - pull)} '
      '${p(size, size - r)}'
      'A${fmt(r)} ${fmt(r)} 0 0 1 ${p(size - r, size)}'
      'C${p(size - r - pull, size)} ${p(mid + pull, size - pinch)} '
      '${p(mid, size - pinch)}'
      'C${p(mid - pull, size - pinch)} ${p(r + pull, size)} ${p(r, size)}'
      'A${fmt(r)} ${fmt(r)} 0 0 1 ${p(0, size - r)}'
      'C${p(0, size - r - pull)} ${p(pinch, mid + pull)} ${p(pinch, mid)}'
      'C${p(pinch, mid - pull)} ${p(0, r + pull)} ${p(0, r)}'
      'A${fmt(r)} ${fmt(r)} 0 0 1 ${p(r, 0)}Z';
}

/// Shield: flat top with round corners, straight sides, a curved point.
String shieldPath(
    double x, double y, double size, double radius, double shoulder, double m) {
  final mid = size / 2;
  String p(double px, double py) => '${fmt(x + px)} ${fmt(y + py)}';
  return 'M${p(radius, 0)}H${fmt(x + size - radius)}'
      'A${fmt(radius)} ${fmt(radius)} 0 0 1 ${p(size, radius)}'
      'V${fmt(y + shoulder)}'
      'C${p(size, shoulder + 1.55 * m)} ${p(mid + 1.6 * m, size)} '
      '${p(mid, size)}'
      'C${p(mid - 1.6 * m, size)} ${p(0, shoulder + 1.55 * m)} '
      '${p(0, shoulder)}'
      'V${fmt(y + radius)}A${fmt(radius)} ${fmt(radius)} 0 0 1 '
      '${p(radius, 0)}Z';
}

/// Width of each stroke of a stitch, as a share of the module.
const double stitchWidth = 0.54;

/// One stair step of a pixel tile's corner, as a share of the module.
const double pixelStep = 0.15;

/// A cross-stitch: two thick strokes along the module's diagonals with
/// round caps.
String stitchPath(double cx, double cy, double unit) {
  final w = unit * stitchWidth;
  final h = unit / 2;
  final half = h * math.sqrt2 - w / 2;
  final bar = <Point>[
    (cx - half, cy - w / 2),
    (cx + half, cy - w / 2),
    (cx + half, cy + w / 2),
    (cx - half, cy + w / 2),
  ];
  final inset = half / math.sqrt2;
  return polygonPath(rotatePoints(bar, cx, cy, 45)) +
      polygonPath(rotatePoints(bar, cx, cy, -45)) +
      circlePath(cx - inset, cy - inset, w / 2) +
      circlePath(cx + inset, cy - inset, w / 2) +
      circlePath(cx + inset, cy + inset, w / 2) +
      circlePath(cx - inset, cy + inset, w / 2);
}

/// A pixel tile: a square whose exposed corners are cut in two steps.
String pixelTilePath(
    double x0, double y0, double size, List<bool> open, double step) {
  final x1 = x0 + size;
  final y1 = y0 + size;
  final s = math.min(step, size / 4);
  final points = <Point>[];
  if (open[0]) {
    points.addAll([
      (x0, y0 + 2 * s),
      (x0 + s, y0 + 2 * s),
      (x0 + s, y0 + s),
      (x0 + 2 * s, y0 + s),
      (x0 + 2 * s, y0),
    ]);
  } else {
    points.add((x0, y0));
  }
  if (open[1]) {
    points.addAll([
      (x1 - 2 * s, y0),
      (x1 - 2 * s, y0 + s),
      (x1 - s, y0 + s),
      (x1 - s, y0 + 2 * s),
      (x1, y0 + 2 * s),
    ]);
  } else {
    points.add((x1, y0));
  }
  if (open[2]) {
    points.addAll([
      (x1, y1 - 2 * s),
      (x1 - s, y1 - 2 * s),
      (x1 - s, y1 - s),
      (x1 - 2 * s, y1 - s),
      (x1 - 2 * s, y1),
    ]);
  } else {
    points.add((x1, y1));
  }
  if (open[3]) {
    points.addAll([
      (x0 + 2 * s, y1),
      (x0 + 2 * s, y1 - s),
      (x0 + s, y1 - s),
      (x0 + s, y1 - 2 * s),
      (x0, y1 - 2 * s),
    ]);
  } else {
    points.add((x0, y1));
  }
  return polygonPath(points);
}
