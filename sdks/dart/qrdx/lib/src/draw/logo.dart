// The centre logo (the engine's logo.tsx): an optional plate behind it and
// a crop to its shape, as plain SVG (a shape, a <clipPath> and an <image>).

import 'dart:math' as math;

import '../js.dart';
import '../node.dart';

/// Rounded corners' radius, as a share of the logo's shorter side.
const double logoRoundedRadius = 0.22;

/// With a plate, the logo is inset this share of the box on each side.
const double logoPlateInset = 0.14;

/// A box in the drawing's user units.
class LogoBox {
  /// A box.
  const LogoBox(this.x, this.y, this.w, this.h);

  /// Left edge.
  final double x;

  /// Top edge.
  final double y;

  /// Width.
  final double w;

  /// Height.
  final double h;
}

QrdxNode _shapeElement(String shape, LogoBox box,
    [Map<String, String> extra = const {}]) {
  if (shape == 'circle') {
    return QrdxNode('circle', {
      'cx': fmt(box.x + box.w / 2),
      'cy': fmt(box.y + box.h / 2),
      'r': fmt(math.min(box.w, box.h) / 2),
      ...extra,
    });
  }
  final radius =
      shape == 'rounded' ? math.min(box.w, box.h) * logoRoundedRadius : 0.0;
  return QrdxNode('rect', {
    'height': fmt(box.h),
    'width': fmt(box.w),
    'x': fmt(box.x),
    'y': fmt(box.y),
    if (radius > 0) 'rx': fmt(radius),
    if (radius > 0) 'ry': fmt(radius),
    ...extra,
  });
}

LogoBox _inset(LogoBox box, double share) {
  final dx = box.w * share;
  final dy = box.h * share;
  return LogoBox(box.x + dx, box.y + dy, box.w - 2 * dx, box.h - 2 * dy);
}

/// The logo `src` in `box`, cropped to `shape` (`square`, `rounded` or
/// `circle`) and on a `plate` colour when one is set. A plain square logo
/// is a bare `<image>`.
QrdxNode renderLogo(
    {required String src, String? shape, String? plate, required LogoBox box}) {
  final logoShape = shape ?? 'square';
  final imageBox =
      plate != null && plate.isNotEmpty ? _inset(box, logoPlateInset) : box;
  final hasPlate = plate != null && plate.isNotEmpty;
  QrdxNode image([String? clipId]) => QrdxNode('image', {
        'height': fmt(imageBox.h),
        'href': src,
        'preserveAspectRatio': 'none',
        'width': fmt(imageBox.w),
        'x': fmt(imageBox.x),
        'y': fmt(imageBox.y),
        if (clipId != null) 'clip-path': 'url(#$clipId)',
      });
  if (logoShape == 'square' && !hasPlate) {
    return image();
  }
  final clipId = logoShape == 'square'
      ? null
      : 'qrdx-logo-${hashString('$logoShape|${fmt(imageBox.x)}|'
          '${fmt(imageBox.y)}|${fmt(imageBox.w)}|${fmt(imageBox.h)}')}';
  return QrdxNode('g', {}, [
    if (hasPlate) _shapeElement(logoShape, box, {'fill': plate}),
    if (clipId != null)
      QrdxNode(
          'clipPath', {'id': clipId}, [_shapeElement(logoShape, imageBox)]),
    image(clipId),
  ]);
}
