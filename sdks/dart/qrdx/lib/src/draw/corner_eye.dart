// The eye frames (the engine's corner-eye.ts): each one is path data drawn
// with fill-rule evenodd, the outer outline then the hole.

import 'dart:math' as math;

import '../js.dart';
import 'gear_path.dart';
import 'shapes.dart';

/// Which finder an eye is drawn for: `top-left`, `top-right` or
/// `bottom-left`.
typedef EyeCorner = String;

String _f(num value) => fmt(value);

int _outerIndex(EyeCorner corner) =>
    corner == 'top-left' ? 0 : (corner == 'top-right' ? 1 : 3);

List<double> _facingRadii(
    EyeCorner corner, double round, double sharp, bool inner) {
  final outer = _outerIndex(corner);
  final opposite = (outer + 2) % 4;
  return [
    for (var i = 0; i < 4; i++)
      i == outer || (inner && i == opposite) ? sharp : round,
  ];
}

String _chamfer(double offsetX, double offsetY, double size, double cut) {
  final m = size / 7;
  final innerCut = math.max(0.0, (cut + math.sqrt2 - 2) * m);
  return polygonPath(octagonPoints(offsetX, offsetY, size, cut * m)) +
      polygonPath(octagonPoints(offsetX + m, offsetY + m, 5 * m, innerCut));
}

String _leaf(double offsetX, double offsetY, double size, EyeCorner corner,
    [bool reverse = false]) {
  final m = size / 7;
  List<double> radii(double round) => reverse
      ? _facingRadii(corner, 0, round, true)
      : _facingRadii(corner, round, 0, true);
  return roundedRectPath(offsetX, offsetY, size, size, radii(2.5 * m)) +
      roundedRectPath(offsetX + m, offsetY + m, 5 * m, 5 * m, radii(1.5 * m));
}

String _drop(double offsetX, double offsetY, double size, EyeCorner corner) {
  final m = size / 7;
  return roundedRectPath(offsetX, offsetY, size, size,
          _facingRadii(corner, 2.6 * m, 0, false)) +
      roundedRectPath(offsetX + m, offsetY + m, 5 * m, 5 * m,
          _facingRadii(corner, 1.6 * m, 0, false));
}

String _squircle(double offsetX, double offsetY, double size) {
  final m = size / 7;
  final cx = offsetX + size / 2;
  final cy = offsetY + size / 2;
  return polygonPath(superellipsePoints(cx, cy, 3.5 * m, 3.5 * m, 4, 96)) +
      polygonPath(superellipsePoints(cx, cy, 2.5 * m, 2.5 * m, 4, 96));
}

String _cushion(double offsetX, double offsetY, double size) {
  final m = size / 7;
  final pinch = 0.12 * m;
  return cushionPath(offsetX, offsetY, size, 1.4 * m, pinch) +
      cushionPath(offsetX + m, offsetY + m, 5 * m, 0.7 * m, pinch);
}

String _shield(double offsetX, double offsetY, double size) {
  final m = size / 7;
  return shieldPath(offsetX, offsetY, size, 0.7 * m, 3.9 * m, m) +
      shieldPath(offsetX + m, offsetY + m, 5 * m, 0.35 * m, 2.7 * m, 0.8 * m);
}

String _petal(double offsetX, double offsetY, double size, EyeCorner corner) {
  final m = size / 7;
  return roundedRectPath(offsetX, offsetY, size, size,
          _facingRadii(corner, 0.5 * m, 2.5 * m, false)) +
      roundedRectPath(offsetX + m, offsetY + m, 5 * m, 5 * m,
          _facingRadii(corner, 0.25 * m, 1.5 * m, false));
}

String _roundHole(double offsetX, double offsetY, double m) =>
    roundedRectPathAll(offsetX + m, offsetY + m, 5 * m, 5 * m, 1.5 * m);

String _porthole(double offsetX, double offsetY, double size) {
  final m = size / 7;
  return polygonPath(superellipsePoints(
          offsetX + size / 2, offsetY + size / 2, 3.5 * m, 3.5 * m, 2.75, 96)) +
      notchedRectPath(offsetX + m, offsetY + m, 5 * m, 5 * m, 0.52 * m);
}

String _notch(double offsetX, double offsetY, double size) {
  final m = size / 7;
  return scoopedRectPath(offsetX, offsetY, size, size, 1.15 * m) +
      scoopedRectPath(offsetX + m, offsetY + m, 5 * m, 5 * m, 0.74 * m);
}

String _plus(double offsetX, double offsetY, double size) {
  final m = size / 7;
  return notchedRectPath(offsetX, offsetY, size, size, 0.8 * m) +
      notchedRectPath(offsetX + m, offsetY + m, 5 * m, 5 * m, 0.52 * m);
}

/// A corner style: round with a radius, or cut (chamfered) by a length.
typedef _CornerStyle = (bool round, double size);

String _cornersPath(
    double x, double y, double size, List<_CornerStyle> corners) {
  final tl = corners[0];
  final tr = corners[1];
  final br = corners[2];
  final bl = corners[3];
  String p(double px, double py) => '${_f(x + px)} ${_f(y + py)}';
  String to(_CornerStyle corner, double toX, double toY) => corner.$1
      ? 'A${_f(corner.$2)} ${_f(corner.$2)} 0 0 1 ${p(toX, toY)}'
      : 'L${p(toX, toY)}';
  return 'M${p(tl.$2, 0)}L${p(size - tr.$2, 0)}${to(tr, size, tr.$2)}'
      'L${p(size, size - br.$2)}${to(br, size - br.$2, size)}'
      'L${p(bl.$2, size)}${to(bl, 0, size - bl.$2)}'
      'L${p(0, tl.$2)}${to(tl, tl.$2, 0)}Z';
}

String _bud(double offsetX, double offsetY, double size, EyeCorner corner) {
  final m = size / 7;
  final outer = _outerIndex(corner);
  final opposite = (outer + 2) % 4;
  bool round(int i) => i == outer || i == opposite;
  final outerCorners = [
    for (var i = 0; i < 4; i++) round(i) ? (true, 2.8 * m) : (false, 1.6 * m),
  ];
  final innerCorners = [
    for (var i = 0; i < 4; i++) round(i) ? (true, 1.5 * m) : (false, 1.01 * m),
  ];
  return _cornersPath(offsetX, offsetY, size, outerCorners) +
      _cornersPath(offsetX + m, offsetY + m, 5 * m, innerCorners);
}

String _bowl(double offsetX, double offsetY, double size) {
  final m = size / 7;
  return _cornersPath(offsetX, offsetY, size, [
        (false, 1.6 * m),
        (false, 1.6 * m),
        (true, 3 * m),
        (true, 3 * m),
      ]) +
      _roundHole(offsetX, offsetY, m);
}

String _square(double offsetX, double offsetY, double size) {
  final m = size / 7;
  return 'M ${_f(offsetX)} ${_f(offsetY)}v ${_f(size)}h ${_f(size)}v -${_f(size)}z'
      'M ${_f(offsetX + m)} ${_f(offsetY + m)}h ${_f(5 * m)}v ${_f(5 * m)}'
      'h -${_f(5 * m)}z';
}

// The rounded and extra-rounded rings: relative arcs around the 7×7 box
// and the 5×5 hole.
String _roundedRing(double offsetX, double offsetY, double size, double r,
    double r2, double m) {
  final outer = 'M ${_f(offsetX + r)} ${_f(offsetY)}'
      'h ${_f(size - 2 * r)}'
      'a ${_f(r)} ${_f(r)} 0 0 1 ${_f(r)} ${_f(r)}'
      'v ${_f(size - 2 * r)}'
      'a ${_f(r)} ${_f(r)} 0 0 1 ${_f(-r)} ${_f(r)}'
      'h ${_f(-(size - 2 * r))}'
      'a ${_f(r)} ${_f(r)} 0 0 1 ${_f(-r)} ${_f(-r)}'
      'v ${_f(-(size - 2 * r))}'
      'a ${_f(r)} ${_f(r)} 0 0 1 ${_f(r)} ${_f(-r)}z';
  final inner = 'M ${_f(offsetX + m + r2)} ${_f(offsetY + m)}'
      'h ${_f(5 * m - 2 * r2)}'
      'a ${_f(r2)} ${_f(r2)} 0 0 1 ${_f(r2)} ${_f(r2)}'
      'v ${_f(5 * m - 2 * r2)}'
      'a ${_f(r2)} ${_f(r2)} 0 0 1 ${_f(-r2)} ${_f(r2)}'
      'h ${_f(-(5 * m - 2 * r2))}'
      'a ${_f(r2)} ${_f(r2)} 0 0 1 ${_f(-r2)} ${_f(-r2)}'
      'v ${_f(-(5 * m - 2 * r2))}'
      'a ${_f(r2)} ${_f(r2)} 0 0 1 ${_f(r2)} ${_f(-r2)}z';
  return outer + inner;
}

String _rounded(double offsetX, double offsetY, double size) {
  final m = size / 7;
  return _roundedRing(offsetX, offsetY, size, m * 0.875, m * 0.4375, m);
}

String _extraRounded(double offsetX, double offsetY, double size) {
  final m = size / 7;
  return _roundedRing(offsetX, offsetY, size, m * 1.5, m * 0.75, m);
}

String _circle(double offsetX, double offsetY, double size) {
  final cx = offsetX + size / 2;
  final cy = offsetY + size / 2;
  // Radii are rounded before they're doubled (see fmt.ts on half circles)
  final outerRadius = roundTo(size / 2);
  final innerRadius = roundTo(size * (2.5 / 7));
  return 'M ${_f(cx - outerRadius)} ${_f(cy)}'
      'a ${_f(outerRadius)} ${_f(outerRadius)} 0 1 0 ${_f(outerRadius * 2)} 0'
      'a ${_f(outerRadius)} ${_f(outerRadius)} 0 1 0 ${_f(-outerRadius * 2)} 0z'
      'M ${_f(cx - innerRadius)} ${_f(cy)}'
      'a ${_f(innerRadius)} ${_f(innerRadius)} 0 1 1 ${_f(innerRadius * 2)} 0'
      'a ${_f(innerRadius)} ${_f(innerRadius)} 0 1 1 ${_f(-innerRadius * 2)} 0z';
}

String _gear(double offsetX, double offsetY, double size) {
  final scale = size / 74.7002;
  return gearTemplate.replaceAllMapped(_placeholder, (m) {
    final coord = double.parse(m[2]!);
    return _f(coord * scale + (m[1] == 'x' ? offsetX : offsetY));
  });
}

final RegExp _placeholder = RegExp(r'\{([xy])([-\d.e]+)\}');

// The diya, message and pointy eyes are drawn in an 80-unit box spanning
// 5..75; this maps that span onto the 7×7 finder.
String _diya(double offsetX, double offsetY, double size) {
  final scale = size / 70;
  double transform(double coord, double offset) => (coord - 5) * scale + offset;
  return 'M ${_f(transform(5, offsetX))} ${_f(transform(30, offsetY))}v ${_f(20 * scale)}a ${_f(25 * scale)} ${_f(25 * scale)}, 0, 0, 0, ${_f(25 * scale)} ${_f(25 * scale)}h ${_f(45 * scale)}v -${_f(45 * scale)}a ${_f(25 * scale)} ${_f(25 * scale)}, 0, 0, 0, -${_f(25 * scale)} -${_f(25 * scale)}h -${_f(20 * scale)}H ${_f(transform(5, offsetX))}zM ${_f(transform(30, offsetX))} ${_f(transform(15, offsetY))}h ${_f(20 * scale)}a ${_f(15 * scale)} ${_f(15 * scale)}, 0, 0, 1, ${_f(15 * scale)} ${_f(15 * scale)}v ${_f(35 * scale)}h -${_f(35 * scale)}a ${_f(15 * scale)} ${_f(15 * scale)}, 0, 0, 1, -${_f(15 * scale)} -${_f(15 * scale)}v -${_f(35 * scale)}z';
}

String _message(double offsetX, double offsetY, double size) {
  final scale = size / 70;
  double transform(double coord, double offset) => (coord - 5) * scale + offset;
  return 'M ${_f(transform(5, offsetX))} ${_f(transform(40, offsetY))}a ${_f(35 * scale)} ${_f(35 * scale)}, 0, 0, 0, ${_f(35 * scale)} ${_f(35 * scale)}h ${_f(30 * scale)}a ${_f(5 * scale)} ${_f(5 * scale)}, 0, 0, 0, ${_f(5 * scale)} -${_f(5 * scale)}v -${_f(30 * scale)}a ${_f(35 * scale)} ${_f(35 * scale)}, 0, 0, 0, -${_f(35 * scale)} -${_f(35 * scale)}a ${_f(35 * scale)} ${_f(35 * scale)}, 0, 0, 0, -${_f(35 * scale)} ${_f(35 * scale)}zM ${_f(transform(40, offsetX))} ${_f(transform(15, offsetY))}a ${_f(25 * scale)} ${_f(25 * scale)}, 0, 0, 1, ${_f(25 * scale)} ${_f(25 * scale)}v ${_f(25 * scale)}h -${_f(25 * scale)}a ${_f(25 * scale)} ${_f(25 * scale)}, 0, 0, 1, -${_f(25 * scale)} -${_f(25 * scale)}a ${_f(25 * scale)} ${_f(25 * scale)}, 0, 0, 1, ${_f(25 * scale)} -${_f(25 * scale)}z';
}

String _pointy(double offsetX, double offsetY, double size) {
  final scale = size / 70;
  double transform(double coord, double offset) => (coord - 5) * scale + offset;
  return 'M ${_f(transform(5, offsetX))} ${_f(transform(30, offsetY))}v ${_f(20 * scale)}a ${_f(25 * scale)} ${_f(25 * scale)}, 0, 0, 0, ${_f(25 * scale)} ${_f(25 * scale)}h ${_f(45 * scale)}v -${_f(45 * scale)}a ${_f(25 * scale)} ${_f(25 * scale)}, 0, 0, 0, -${_f(25 * scale)} -${_f(25 * scale)}h -${_f(20 * scale)}a ${_f(25 * scale)} ${_f(25 * scale)}, 0, 0, 0, -${_f(25 * scale)} ${_f(25 * scale)}M ${_f(transform(30, offsetX))} ${_f(transform(15, offsetY))}h ${_f(20 * scale)}a ${_f(15 * scale)} ${_f(15 * scale)}, 0, 0, 1, ${_f(15 * scale)} ${_f(15 * scale)}v ${_f(35 * scale)}h -${_f(35 * scale)}a ${_f(15 * scale)} ${_f(15 * scale)}, 0, 0, 1, -${_f(15 * scale)} -${_f(15 * scale)}v -${_f(20 * scale)}a ${_f(15 * scale)} ${_f(15 * scale)}, 0, 0, 1, ${_f(15 * scale)} -${_f(15 * scale)}z';
}

/// The eye frame `pattern` in the 7×7 box at (`offsetX`, `offsetY`), as
/// path data drawn with fill-rule evenodd.
String cornerEyePath(double offsetX, double offsetY, double size,
    String pattern, EyeCorner corner) {
  switch (pattern) {
    case 'leaf':
      return _leaf(offsetX, offsetY, size, corner);
    case 'leaf-reverse':
      return _leaf(offsetX, offsetY, size, corner, true);
    case 'drop':
      return _drop(offsetX, offsetY, size, corner);
    case 'octagon':
      return _chamfer(offsetX, offsetY, size, 1.6);
    case 'bevel':
      return _chamfer(offsetX, offsetY, size, 1.1);
    case 'squircle':
      return _squircle(offsetX, offsetY, size);
    case 'cushion':
      return _cushion(offsetX, offsetY, size);
    case 'shield':
      return _shield(offsetX, offsetY, size);
    case 'petal':
      return _petal(offsetX, offsetY, size, corner);
    case 'porthole':
      return _porthole(offsetX, offsetY, size);
    case 'notch':
      return _notch(offsetX, offsetY, size);
    case 'plus':
      return _plus(offsetX, offsetY, size);
    case 'bud':
      return _bud(offsetX, offsetY, size, corner);
    case 'bowl':
      return _bowl(offsetX, offsetY, size);
    case 'gear':
      return _gear(offsetX, offsetY, size);
    case 'rounded':
      return _rounded(offsetX, offsetY, size);
    case 'circle':
      return _circle(offsetX, offsetY, size);
    case 'diya':
      return _diya(offsetX, offsetY, size);
    case 'extra-rounded':
      return _extraRounded(offsetX, offsetY, size);
    case 'message':
      return _message(offsetX, offsetY, size);
    case 'pointy':
      return _pointy(offsetX, offsetY, size);
    default:
      return _square(offsetX, offsetY, size);
  }
}
