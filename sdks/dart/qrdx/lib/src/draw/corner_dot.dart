// The eye centres (the engine's corner-dot.tsx), 3 × 3 modules each.

import 'dart:math' as math;

import '../js.dart';
import '../node.dart';
import 'shapes.dart';

String _f(num value) => fmt(value);

int _outerIndex(String corner) =>
    corner == 'top-left' ? 0 : (corner == 'top-right' ? 1 : 3);

String _rotate(num angle, double cx, double cy) =>
    'rotate(${_f(angle)},${_f(cx)},${_f(cy)})';

QrdxNode _path(String d) => QrdxNode('path', {'d': d});

/// The eye centre `pattern` centred on (`cx`, `cy`).
QrdxNode cornerDot(
    double cx, double cy, double radius, String pattern, String corner) {
  final size = radius * 2;
  final halfSize = radius;
  final m = size / 3;

  switch (pattern) {
    case 'leaf':
    case 'leaf-reverse':
    case 'drop':
    case 'drop-reverse':
      final outer = _outerIndex(corner);
      final inner = (outer + 2) % 4;
      final round = 1.3 * m;
      final sharp = 0.7 * m;
      bool isSharp(int i) {
        switch (pattern) {
          case 'leaf':
            return i == outer || i == inner;
          case 'leaf-reverse':
            return !(i == outer || i == inner);
          case 'drop':
            return i == outer;
          default:
            return i == inner;
        }
      }

      return _path(roundedRectPath(cx - radius, cy - radius, size, size, [
        for (var i = 0; i < 4; i++) isSharp(i) ? sharp : round,
      ]));

    case 'extra-rounded':
      return _path(
          roundedRectPathAll(cx - radius, cy - radius, size, size, 1.15 * m));

    case 'plus':
      final a = 1.15 * m;
      final l = radius;
      return _path(polygonPath([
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
      ]));

    case 'cross-rounded':
      final a = 1.15 * m;
      final r = 0.5 * m;
      return _path(roundedRectPathAll(cx - radius, cy - a, size, 2 * a, r) +
          roundedRectPathAll(cx - a, cy - radius, 2 * a, size, r));

    case 'hexagon':
      return _path(polygonPath(regularPolygon(cx, cy, 1.72 * m, 6)));

    case 'octagon':
      return _path(polygonPath(
          regularPolygon(cx, cy, radius / math.cos(math.pi / 8), 8, 22.5)));

    case 'flower':
      final d = 0.6 * m;
      final petal = 0.9 * m;
      return _path(circlePath(cx - d, cy - d, petal) +
          circlePath(cx + d, cy - d, petal) +
          circlePath(cx + d, cy + d, petal) +
          circlePath(cx - d, cy + d, petal) +
          circlePath(cx, cy, 1.2 * m));

    case 'heart':
      return _path(heartPath(cx, cy + 0.12 * m, 3.5 * m));

    case 'squircle':
      return _path(
          polygonPath(superellipsePoints(cx, cy, radius, radius, 4, 64)));

    case 'dots':
      final dots = StringBuffer();
      for (final dy in const [-1, 0, 1]) {
        for (final dx in const [-1, 0, 1]) {
          dots.write(
              circlePath(cx + dx * m * 0.82, cy + dy * m * 0.82, 0.58 * m));
        }
      }
      return _path(dots.toString());

    case 'cushion':
      return _path(
          cushionPath(cx - radius, cy - radius, size, 0.6 * m, 0.15 * m));

    case 'square':
      return QrdxNode('rect', {
        'height': _f(size),
        'transform': _rotate(0, cx, cy),
        'width': _f(size),
        'x': _f(cx - halfSize),
        'y': _f(cy - halfSize),
      });

    case 'rounded':
      return QrdxNode('rect', {
        'height': _f(size),
        'rx': _f(radius * 0.5),
        'ry': _f(radius * 0.5),
        'transform': _rotate(0, cx, cy),
        'width': _f(size),
        'x': _f(cx - halfSize),
        'y': _f(cy - halfSize),
      });

    case 'message':
    case 'message-reverse':
      final scale = size / 30;
      double transformX(double coord) => (coord - 40) * scale + cx;
      double transformY(double coord) => (coord - 40) * scale + cy;
      return QrdxNode('path', {
        'clip-rule': 'evenodd',
        'd':
            'M ${_f(transformX(25))} ${_f(transformY(35.714285714285715))}v ${_f(8.571428571428571 * scale)}a ${_f(10.714285714285714 * scale)} ${_f(10.714285714285714 * scale)}, 0, 0, 0, ${_f(10.714285714285714 * scale)} ${_f(10.714285714285714 * scale)}h ${_f(19.285714285714285 * scale)}v -${_f(19.285714285714285 * scale)}a ${_f(10.714285714285714 * scale)} ${_f(10.714285714285714 * scale)}, 0, 0, 0, -${_f(10.714285714285714 * scale)} -${_f(10.714285714285714 * scale)}h -${_f(8.571428571428571 * scale)}a ${_f(10.714285714285714 * scale)} ${_f(10.714285714285714 * scale)}, 0, 0, 0, -${_f(10.714285714285714 * scale)} ${_f(10.714285714285714 * scale)}',
        'transform': _rotate(pattern == 'message' ? 0 : -180, cx, cy),
      });

    case 'diya':
      final scale = size / 30;
      double transformX(double coord) => (coord - 40) * scale + cx;
      double transformY(double coord) => (coord - 40) * scale + cy;
      return QrdxNode('path', {
        'clip-rule': 'evenodd',
        'd':
            'M ${_f(transformX(25))} ${_f(transformY(35.714285714285715))}v ${_f(8.571428571428571 * scale)}a ${_f(10.714285714285714 * scale)} ${_f(10.714285714285714 * scale)}, 0, 0, 0, ${_f(10.714285714285714 * scale)} ${_f(10.714285714285714 * scale)}h ${_f(19.285714285714285 * scale)}v -${_f(19.285714285714285 * scale)}a ${_f(10.714285714285714 * scale)} ${_f(10.714285714285714 * scale)}, 0, 0, 0, -${_f(10.714285714285714 * scale)} -${_f(10.714285714285714 * scale)}h -${_f(8.571428571428571 * scale)}H ${_f(transformX(25))}z',
        'transform': _rotate(0, cx, cy),
      });

    case 'diya-reverse':
      final scale = size / 30;
      double transformX(double coord) => (coord - 40) * scale + cx;
      double transformY(double coord) => (coord - 40) * scale + cy;
      return QrdxNode('path', {
        'clip-rule': 'evenodd',
        'd':
            'M ${_f(transformX(25))} ${_f(transformY(35.714285714285715))}v ${_f(19.285714285714285 * scale)}h ${_f(19.285714285714285 * scale)}a ${_f(10.714285714285714 * scale)} ${_f(10.714285714285714 * scale)}, 0, 0, 0, ${_f(10.714285714285714 * scale)} -${_f(10.714285714285714 * scale)}v -${_f(19.285714285714285 * scale)}h -${_f(19.285714285714285 * scale)}a ${_f(10.714285714285714 * scale)} ${_f(10.714285714285714 * scale)}, 0, 0, 0, -${_f(10.714285714285714 * scale)} ${_f(10.714285714285714 * scale)}z',
        'transform': _rotate(0, cx, cy),
      });

    case 'rounded-triangle':
      final scale = size / 21;
      double transformX(double coord) => (coord - 40) * scale + cx;
      double transformY(double coord) => (coord - 40) * scale + cy;
      return QrdxNode('path', {
        'd':
            'M ${_f(transformX(33.57142857142857))} ${_f(transformY(29.285714285714285))}h ${_f(12.857142857142856 * scale)}c ${_f(4.285714285714286 * scale)} 0 ${_f(4.285714285714286 * scale)} ${_f(4.285714285714286 * scale)} ${_f(4.285714285714286 * scale)} ${_f(4.285714285714286 * scale)}v ${_f(12.857142857142856 * scale)}c 0 ${_f(4.285714285714286 * scale)} -${_f(4.285714285714286 * scale)} ${_f(4.285714285714286 * scale)} -${_f(4.285714285714286 * scale)} ${_f(4.285714285714286 * scale)}h -${_f(12.857142857142856 * scale)}c -${_f(4.285714285714286 * scale)} 0 -${_f(4.285714285714286 * scale)} -${_f(4.285714285714286 * scale)} -${_f(4.285714285714286 * scale)} -${_f(4.285714285714286 * scale)}v -${_f(12.857142857142856 * scale)}c 0 -${_f(4.285714285714286 * scale)} ${_f(4.285714285714286 * scale)} -${_f(4.285714285714286 * scale)} ${_f(4.285714285714286 * scale)} -${_f(4.285714285714286 * scale)}z',
        'transform': _rotate(45, cx, cy),
      });

    default:
      return QrdxNode('circle', {
        'cx': _f(cx),
        'cy': _f(cy),
        'r': _f(radius),
        'transform': _rotate(0, cx, cy),
      });
  }
}
